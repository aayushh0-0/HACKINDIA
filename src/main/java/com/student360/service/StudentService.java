package com.student360.service;

import com.student360.dto.*;
import com.student360.entity.*;
import com.student360.entity.id.StudentSkillId;
import com.student360.enums.CollegeTier;
import com.student360.enums.Role;
import com.student360.enums.SkillCategory;
import com.student360.exception.BadRequestException;
import com.student360.exception.ForbiddenException;
import com.student360.exception.ResourceNotFoundException;
import com.student360.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class StudentService {

    private final StudentRepository studentRepository;
    private final StudentSkillRepository studentSkillRepository;
    private final AcademicScoreRepository academicScoreRepository;
    private final AchievementRepository achievementRepository;
    private final ApplicationRepository applicationRepository;
    private final SkillRepository skillRepository;
    private final FacultyRepository facultyRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final InstitutionRepository institutionRepository;
    private final CareerGoalRepository careerGoalRepository;
    private final CurrentUserService currentUserService;
    private final SkillComputationService skillComputationService;
    private final StudentStatusService studentStatusService;

    public StudentService(
            StudentRepository studentRepository,
            StudentSkillRepository studentSkillRepository,
            AcademicScoreRepository academicScoreRepository,
            AchievementRepository achievementRepository,
            ApplicationRepository applicationRepository,
            SkillRepository skillRepository,
            FacultyRepository facultyRepository,
            ParentStudentRepository parentStudentRepository,
            InstitutionRepository institutionRepository,
            CareerGoalRepository careerGoalRepository,
            CurrentUserService currentUserService,
            SkillComputationService skillComputationService,
            StudentStatusService studentStatusService
    ) {
        this.studentRepository = studentRepository;
        this.studentSkillRepository = studentSkillRepository;
        this.academicScoreRepository = academicScoreRepository;
        this.achievementRepository = achievementRepository;
        this.applicationRepository = applicationRepository;
        this.skillRepository = skillRepository;
        this.facultyRepository = facultyRepository;
        this.parentStudentRepository = parentStudentRepository;
        this.institutionRepository = institutionRepository;
        this.careerGoalRepository = careerGoalRepository;
        this.currentUserService = currentUserService;
        this.skillComputationService = skillComputationService;
        this.studentStatusService = studentStatusService;
    }

    public List<StudentSummaryDto> listStudentsForCurrentUser() {
        User user = currentUserService.getCurrentUser();
        List<Student> students = switch (user.getRole()) {
            case STUDENT -> studentRepository.findByUser_Id(user.getId()).stream().toList();
            case PARENT -> {
                Parent parent = currentUserService.getCurrentParent();
                yield parentStudentRepository.findByParent_Id(parent.getId()).stream()
                        .map(ParentStudent::getStudent)
                        .toList();
            }
            case FACULTY -> {
                Faculty faculty = currentUserService.getCurrentFaculty();
                if (faculty.getInstitution() == null) {
                    yield List.of();
                }
                yield studentRepository.findByInstitution_Id(faculty.getInstitution().getId());
            }
            case RECRUITER -> studentRepository.findAll();
            default -> throw new ForbiddenException("Access denied");
        };
        return students.stream().map(this::toSummaryDto).toList();
    }

    public StudentDetailDto getStudent(Long id) {
        Student student = getAccessibleStudent(id);
        return toDetailDto(student, includeSensitiveFields());
    }

    @Transactional
    public StudentDetailDto updateStudent(Long id, UpdateStudentRequest request) {
        Student student = getAccessibleStudent(id);
        User user = currentUserService.getCurrentUser();
        boolean isFaculty = user.getRole() == Role.FACULTY;
        boolean isSelf = user.getRole() == Role.STUDENT
                && studentRepository.findByUser_Id(user.getId()).map(Student::getId).orElse(-1L).equals(id);

        if (!isSelf && !isFaculty) {
            throw new ForbiddenException("Cannot update this student");
        }

        if (request.getName() != null) {
            student.getUser().setName(request.getName());
        }
        if (request.getPhone() != null) {
            student.getUser().setPhone(request.getPhone());
        }
        if (request.getAge() != null) {
            student.setAge(request.getAge());
        }
        if (request.getGender() != null) {
            student.setGender(request.getGender());
        }
        if (request.getCourse() != null) {
            student.setCourse(request.getCourse());
        }
        if (request.getYear() != null) {
            student.setYear(request.getYear());
        }
        if (request.getEducationLevel() != null) {
            student.setEducationLevel(request.getEducationLevel());
        }
        if (request.getInstitution() != null) {
            applyInstitution(student, request.getInstitution(), request.getTier());
        } else if (request.getTier() != null && student.getInstitution() != null) {
            student.getInstitution().setTier(request.getTier());
        }
        if (request.getGoalId() != null && !request.getGoalId().isBlank()) {
            student.setGoal(resolveGoal(request.getGoalId()));
        }
        if (request.getStatusNote() != null && (isFaculty || isSelf)) {
            student.setStatusNote(request.getStatusNote());
        }
        if (request.getStatus() != null && isFaculty) {
            student.setStatus(request.getStatus());
        }

        studentRepository.save(student);
        return toDetailDto(student, includeSensitiveFields());
    }

    @Transactional
    public StudentDetailDto upsertSkill(Long studentId, AddSkillRequest request) {
        Student student = getAccessibleStudent(studentId);
        ensureCanModifyProfile(student);

        Skill skill = skillRepository.findByName(request.getName())
                .orElseGet(() -> {
                    Skill created = new Skill();
                    created.setName(request.getName());
                    created.setCategory(SkillCategory.TECHNICAL);
                    return skillRepository.save(created);
                });

        StudentSkill studentSkill = studentSkillRepository
                .findByStudent_IdAndSkill_Id(studentId, skill.getId())
                .orElseGet(() -> {
                    StudentSkill created = new StudentSkill();
                    created.setId(new StudentSkillId(studentId, skill.getId()));
                    created.setStudent(student);
                    created.setSkill(skill);
                    return created;
                });
        studentSkill.setProficiency(request.getProficiency());
        studentSkillRepository.save(studentSkill);
        studentStatusService.recalculate(student); // skills changed, so re-check at-risk status

        return toDetailDto(student, includeSensitiveFields());
    }

    @Transactional
    public StudentDetailDto removeSkill(Long studentId, String skillName) {
        Student student = getAccessibleStudent(studentId);
        ensureCanModifyProfile(student);

        Skill skill = skillRepository.findByName(skillName)
                .orElseThrow(() -> new ResourceNotFoundException("Skill not found"));
        studentSkillRepository.deleteByStudent_IdAndSkill_Id(studentId, skill.getId());
        studentStatusService.recalculate(student); // skills changed, so re-check at-risk status

        return toDetailDto(student, includeSensitiveFields());
    }

    @Transactional
    public StudentDetailDto addAchievement(Long studentId, AchievementRequest request) {
        Student student = getAccessibleStudent(studentId);
        ensureCanModifyProfile(student);

        Achievement achievement = new Achievement();
        achievement.setStudent(student);
        achievement.setType(request.getType());
        achievement.setTitle(request.getTitle());
        achievement.setOrg(request.getOrg());
        achievement.setDetail(request.getDetail());
        if (request.getDate() != null) {
            achievement.setAwardedOn(LocalDate.parse(request.getDate()));
        }
        achievementRepository.save(achievement);

        return toDetailDto(student, includeSensitiveFields());
    }

    @Transactional
    public StudentDetailDto removeAchievement(Long studentId, Long achievementId) {
        Student student = getAccessibleStudent(studentId);
        ensureCanModifyProfile(student);

        Achievement achievement = achievementRepository.findById(achievementId)
                .orElseThrow(() -> new ResourceNotFoundException("Achievement not found"));
        if (!achievement.getStudent().getId().equals(studentId)) {
            throw new ForbiddenException("Achievement does not belong to this student");
        }
        achievementRepository.delete(achievement);

        return toDetailDto(student, includeSensitiveFields());
    }

    @Transactional
    public StudentDetailDto assignMentor(Long studentId, AssignMentorRequest request) {
        currentUserService.requireRole(Role.FACULTY);
        Student student = getAccessibleStudent(studentId);

        if (request.getFacultyId() == null) {
            student.setMentor(null);
        } else {
            Faculty mentor = facultyRepository.findById(request.getFacultyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Faculty not found"));
            student.setMentor(mentor);
        }

        studentRepository.save(student);
        return toDetailDto(student, true);
    }

    public RoadmapDto getRoadmap(Long studentId) {
        Student student = getAccessibleStudent(studentId);
        return skillComputationService.buildRoadmap(student);
    }

    /**
     * Opportunity Inequality Detector for one student: is there a peer with the same career goal
     * and a similar skill index (within 10 points) who applied to at least 3 more opportunities?
     * The comparison runs on the server so the student never receives other students' data.
     */
    public com.student360.dto.InequalityNudgeDto getInequalityNudge(Long studentId) {
        Student student = getAccessibleStudent(studentId);
        int myFit = skillComputationService.goalFitIndex(student);
        long myApps = applicationRepository.countByStudent_Id(student.getId());

        long bestPeerApps = -1;
        for (Student peer : studentRepository.findByGoal_Id(student.getGoal().getId())) {
            if (peer.getId().equals(student.getId())) continue;
            int peerFit = skillComputationService.goalFitIndex(peer);
            long peerApps = applicationRepository.countByStudent_Id(peer.getId());
            if (Math.abs(peerFit - myFit) <= 10 && peerApps - myApps >= 3 && peerApps > bestPeerApps) {
                bestPeerApps = peerApps;
            }
        }
        return new com.student360.dto.InequalityNudgeDto(bestPeerApps >= 0, myFit, myApps, Math.max(bestPeerApps, 0));
    }

    private Student getAccessibleStudent(Long id) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
        User user = currentUserService.getCurrentUser();

        boolean allowed = switch (user.getRole()) {
            case STUDENT -> studentRepository.findByUser_Id(user.getId())
                    .map(Student::getId)
                    .map(studentId -> studentId.equals(id))
                    .orElse(false);
            case PARENT -> {
                Parent parent = currentUserService.getCurrentParent();
                yield parentStudentRepository.findByParent_Id(parent.getId()).stream()
                        .anyMatch(link -> link.getStudent().getId().equals(id));
            }
            case FACULTY -> {
                Faculty faculty = currentUserService.getCurrentFaculty();
                yield student.getInstitution() != null
                        && faculty.getInstitution() != null
                        && student.getInstitution().getId().equals(faculty.getInstitution().getId());
            }
            case RECRUITER -> true;
            default -> false;
        };

        if (!allowed) {
            throw new ForbiddenException("Access denied");
        }
        return student;
    }

    private void ensureCanModifyProfile(Student student) {
        User user = currentUserService.getCurrentUser();
        if (user.getRole() != Role.STUDENT) {
            throw new ForbiddenException("Only students can modify their own profile");
        }
        Long ownId = studentRepository.findByUser_Id(user.getId())
                .map(Student::getId)
                .orElseThrow(() -> new ForbiddenException("Student profile not found"));
        if (!ownId.equals(student.getId())) {
            throw new ForbiddenException("Cannot modify another student's profile");
        }
    }

    private boolean includeSensitiveFields() {
        Role role = currentUserService.getCurrentUser().getRole();
        return role != Role.RECRUITER;
    }

    private StudentSummaryDto toSummaryDto(Student student) {
        StudentSummaryDto dto = new StudentSummaryDto();
        dto.setId(student.getId());
        dto.setName(student.getUser().getName());
        dto.setAvatarInitials(SkillComputationService.initials(student.getUser().getName()));
        dto.setGoalId(student.getGoal().getSlug());
        dto.setGoalName(student.getGoal().getName());
        if (student.getInstitution() != null) {
            dto.setInstitution(student.getInstitution().getName());
            dto.setTier(student.getInstitution().getTier());
        }
        dto.setYear(student.getYear());
        dto.setStatus(student.getStatus());
        dto.setGoalFitIndex(skillComputationService.goalFitIndex(student));
        dto.setOpportunityApplications(applicationRepository.countByStudent_Id(student.getId()));
        return dto;
    }

    private StudentDetailDto toDetailDto(Student student, boolean includeSensitive) {
        StudentDetailDto dto = new StudentDetailDto();
        StudentSummaryDto summary = toSummaryDto(student);
        dto.setId(summary.getId());
        dto.setName(summary.getName());
        dto.setAvatarInitials(summary.getAvatarInitials());
        dto.setGoalId(summary.getGoalId());
        dto.setGoalName(summary.getGoalName());
        dto.setInstitution(summary.getInstitution());
        dto.setTier(summary.getTier());
        dto.setYear(summary.getYear());
        dto.setStatus(summary.getStatus());
        dto.setGoalFitIndex(summary.getGoalFitIndex());
        dto.setOpportunityApplications(summary.getOpportunityApplications());

        dto.setAge(student.getAge());
        dto.setGender(student.getGender());
        dto.setPhone(student.getUser().getPhone());
        dto.setCourse(student.getCourse());
        dto.setEducationLevel(student.getEducationLevel());

        if (includeSensitive) {
            dto.setStatusNote(student.getStatusNote());
        }

        if (student.getMentor() != null) {
            dto.setMentorId(student.getMentor().getId());
            dto.setMentorName(student.getMentor().getUser().getName());
        }

        dto.setSkills(studentSkillRepository.findByStudent_Id(student.getId()).stream()
                .map(ss -> new SkillProficiencyDto(ss.getSkill().getName(), ss.getProficiency()))
                .toList());

        dto.setSubjects(academicScoreRepository.findByStudent_Id(student.getId()).stream()
                .map(score -> new SubjectScoreDto(score.getSubject(), score.getScore()))
                .toList());

        dto.setAchievements(achievementRepository.findByStudent_Id(student.getId()).stream()
                .map(this::toAchievementDto)
                .toList());

        return dto;
    }

    private AchievementDto toAchievementDto(Achievement achievement) {
        AchievementDto dto = new AchievementDto();
        dto.setId(achievement.getId());
        dto.setType(achievement.getType());
        dto.setTitle(achievement.getTitle());
        dto.setOrg(achievement.getOrg());
        dto.setDetail(achievement.getDetail());
        if (achievement.getAwardedOn() != null) {
            dto.setDate(achievement.getAwardedOn().toString());
        }
        return dto;
    }

    private CareerGoal resolveGoal(String goalIdOrSlug) {
        try {
            long id = Long.parseLong(goalIdOrSlug);
            return careerGoalRepository.findById(id)
                    .orElseThrow(() -> new ResourceNotFoundException("Goal not found"));
        } catch (NumberFormatException ex) {
            return careerGoalRepository.findBySlug(goalIdOrSlug)
                    .orElseThrow(() -> new ResourceNotFoundException("Goal not found"));
        }
    }

    private void applyInstitution(Student student, String name, CollegeTier tier) {
        if (name == null || name.isBlank()) {
            student.setInstitution(null);
            return;
        }
        Institution institution = institutionRepository.findByName(name.trim())
                .orElseGet(() -> {
                    Institution created = new Institution();
                    created.setName(name.trim());
                    created.setTier(tier != null ? tier : CollegeTier.TIER_3);
                    return institutionRepository.save(created);
                });
        if (tier != null) {
            institution.setTier(tier);
        }
        student.setInstitution(institution);
    }
}
