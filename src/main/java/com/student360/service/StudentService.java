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
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;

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
    private final AchievementCertificateStore certificateStore;
    private final ResumeTextStore resumeTextStore;
    private final ProficiencyService proficiencyService;
    private final SkillDictionary skillDictionary;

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
            StudentStatusService studentStatusService,
            AchievementCertificateStore certificateStore,
            ResumeTextStore resumeTextStore,
            ProficiencyService proficiencyService,
            SkillDictionary skillDictionary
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
        this.certificateStore = certificateStore;
        this.resumeTextStore = resumeTextStore;
        this.proficiencyService = proficiencyService;
        this.skillDictionary = skillDictionary;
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

    /** Skills can't be typed in by hand: they come only from the student's resume. */
    public StudentDetailDto upsertSkill(Long studentId, AddSkillRequest request) {
        throw new ForbiddenException("Skills are built from your resume. Upload your resume on the Profile page.");
    }

    /** Skills can't be removed by hand either: they come only from the student's resume. */
    public StudentDetailDto removeSkill(Long studentId, String skillName) {
        throw new ForbiddenException("Skills are built from your resume. Upload your resume on the Profile page.");
    }

    private static final Set<String> SOFT_SKILLS = Set.of(
            "communication", "leadership", "problem solving", "teamwork", "time management", "agile", "scrum");
    private static final int MAX_RESUME_CHARS = 100_000;

    /**
     * Builds the student's skill profile from their resume. This happens once: after that the
     * profile keeps growing from achievements (see {@link #addAchievementWithProof}).
     * Each skill's proficiency is calculated from evidence (see {@link ProficiencyService}).
     */
    @Transactional
    public StudentDetailDto applyResume(Long studentId, ResumeSkillsRequest request) {
        Student student = getAccessibleStudent(studentId);
        ensureCanModifyProfile(student);
        if (student.isResumeUploaded()) {
            throw new BadRequestException("Your profile is already built from your resume. Add achievements to keep your skills up to date.");
        }

        List<String> names = request.skills() == null ? List.of() : request.skills().stream()
                .filter(name -> name != null && !name.isBlank() && name.trim().length() <= 60)
                .map(String::trim)
                .distinct()
                .limit(60)
                .toList();
        String text = request.text() == null ? "" : request.text();
        if (text.length() > MAX_RESUME_CHARS) text = text.substring(0, MAX_RESUME_CHARS);
        resumeTextStore.save(studentId, request.fileName(), text);

        List<String> proofTexts = proofTexts(studentId);
        for (String name : names) {
            addOrRaiseSkill(student, name, text, proofTexts);
        }

        student.setResumeUploaded(true);
        studentRepository.save(student);
        studentStatusService.recalculate(student); // profile built, so re-check status

        return toDetailDto(student, includeSensitiveFields());
    }

    /** Adds the skill to the student (creating it in the catalogue if new), or raises its level. Never lowers it. */
    private void addOrRaiseSkill(Student student, String name, String resumeText, List<String> proofTexts) {
        Skill skill = skillRepository.findByName(name).orElseGet(() -> {
            Skill created = new Skill();
            created.setName(name);
            created.setCategory(SOFT_SKILLS.contains(name.toLowerCase()) ? SkillCategory.SOFT : SkillCategory.TECHNICAL);
            return skillRepository.save(created);
        });
        int calculated = proficiencyService.score(skill.getName(), resumeText, proofTexts).score();
        StudentSkill studentSkill = studentSkillRepository.findByStudent_IdAndSkill_Id(student.getId(), skill.getId())
                .orElseGet(() -> {
                    StudentSkill created = new StudentSkill();
                    created.setId(new StudentSkillId(student.getId(), skill.getId()));
                    created.setStudent(student);
                    created.setSkill(skill);
                    return created;
                });
        if (studentSkill.getProficiency() < calculated || studentSkill.getProficiency() == 0) {
            studentSkill.setProficiency(Math.max(studentSkill.getProficiency(), calculated));
            studentSkillRepository.save(studentSkill);
        }
    }

    /**
     * Keeps the profile (and the auto-built resume) up to date after an achievement with proof is added:
     * 1. skills named in the achievement are added (e.g. "5 stars in Problem Solving on HackerRank" → Problem Solving),
     * 2. every skill is re-scored, so proof can raise skills the student already had.
     */
    private void updateSkillsFromAchievements(Student student, Achievement achievement) {
        String resumeText = resumeTextStore.findText(student.getId()).orElse("");
        List<String> proofTexts = proofTexts(student.getId());
        for (String name : skillDictionary.extract(achievementText(achievement))) {
            addOrRaiseSkill(student, name, resumeText, proofTexts);
        }
        for (StudentSkill studentSkill : studentSkillRepository.findByStudent_Id(student.getId())) {
            addOrRaiseSkill(student, studentSkill.getSkill().getName(), resumeText, proofTexts);
        }
        studentStatusService.recalculate(student);
    }

    private static String achievementText(Achievement a) {
        return String.join(" ",
                a.getTitle() == null ? "" : a.getTitle(),
                a.getOrg() == null ? "" : a.getOrg(),
                a.getDetail() == null ? "" : a.getDetail());
    }

    /** Text of every achievement that has proof: a certificate file or a profile link. */
    private List<String> proofTexts(Long studentId) {
        Map<Long, String> withCertificate = certificateStore.fileNamesForStudent(studentId);
        return achievementRepository.findByStudent_Id(studentId).stream()
                .filter(a -> withCertificate.containsKey(a.getId())
                        || (a.getEvidenceUrl() != null && !a.getEvidenceUrl().isBlank()))
                .map(StudentService::achievementText)
                .toList();
    }

    /** Achievements now always need proof, so the plain JSON endpoint is closed. */
    public StudentDetailDto addAchievement(Long studentId, AchievementRequest request) {
        throw new BadRequestException("Add the certificate or a profile link as proof of the achievement.");
    }

    private static final long MAX_CERTIFICATE_BYTES = 5L * 1024 * 1024;
    private static final Set<String> CERTIFICATE_TYPES = Set.of(
            "application/pdf", "image/png", "image/jpeg", "image/webp");

    /**
     * New achievement with its proof: a certificate file, a profile link (e.g. HackerRank, LeetCode), or both.
     * The skills it names are added to the profile.
     */
    @Transactional
    public StudentDetailDto addAchievementWithProof(Long studentId, AchievementRequest request, MultipartFile file, String link) {
        boolean hasFile = file != null && !file.isEmpty();
        String cleanLink = link == null ? "" : link.trim();
        if (!hasFile && cleanLink.isEmpty()) {
            throw new BadRequestException("Add the certificate or a link to your profile as proof.");
        }
        if (hasFile) validateCertificate(file);
        if (!cleanLink.isEmpty()) validateLink(cleanLink);
        if (request.getTitle() == null || request.getTitle().isBlank()) {
            throw new BadRequestException("Please enter a title.");
        }
        Student student = getAccessibleStudent(studentId);
        ensureCanModifyProfile(student);

        Achievement achievement = new Achievement();
        achievement.setStudent(student);
        achievement.setType(request.getType());
        achievement.setTitle(request.getTitle().trim());
        achievement.setOrg(request.getOrg() == null || request.getOrg().isBlank() ? "—" : request.getOrg().trim());
        achievement.setDetail(request.getDetail());
        achievement.setEvidenceUrl(cleanLink.isEmpty() ? null : cleanLink);
        achievement.setAwardedOn(request.getDate() == null || request.getDate().isBlank()
                ? LocalDate.now() : LocalDate.parse(request.getDate()));
        achievement = achievementRepository.save(achievement);
        if (hasFile) storeCertificate(achievement.getId(), file);
        updateSkillsFromAchievements(student, achievement);

        return toDetailDto(student, includeSensitiveFields());
    }

    /** Attach or replace the certificate of an existing achievement. */
    @Transactional
    public StudentDetailDto attachCertificate(Long studentId, Long achievementId, MultipartFile file) {
        validateCertificate(file);
        Student student = getAccessibleStudent(studentId);
        ensureCanModifyProfile(student);
        Achievement achievement = getStudentAchievement(studentId, achievementId);
        storeCertificate(achievement.getId(), file);
        updateSkillsFromAchievements(student, achievement);
        return toDetailDto(student, includeSensitiveFields());
    }

    private void validateLink(String link) {
        if (link.length() > 500 || !link.matches("(?i)https?://[^\\s<>\"']+")) {
            throw new BadRequestException("Enter a valid link starting with http:// or https://");
        }
    }

    /** Anyone who may view the student (the student, their parent, their faculty, recruiters) may view certificates. */
    public AchievementCertificateStore.Certificate getCertificate(Long studentId, Long achievementId) {
        getAccessibleStudent(studentId);
        getStudentAchievement(studentId, achievementId);
        return certificateStore.find(achievementId)
                .orElseThrow(() -> new ResourceNotFoundException("No certificate uploaded for this achievement"));
    }

    private Achievement getStudentAchievement(Long studentId, Long achievementId) {
        Achievement achievement = achievementRepository.findById(achievementId)
                .orElseThrow(() -> new ResourceNotFoundException("Achievement not found"));
        if (!achievement.getStudent().getId().equals(studentId)) {
            throw new ForbiddenException("Achievement does not belong to this student");
        }
        return achievement;
    }

    private void validateCertificate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Please attach the certificate (PDF or image).");
        }
        if (file.getSize() > MAX_CERTIFICATE_BYTES) {
            throw new BadRequestException("Certificate is too large. Maximum size is 5 MB.");
        }
        if (file.getContentType() == null || !CERTIFICATE_TYPES.contains(file.getContentType())) {
            throw new BadRequestException("Certificate must be a PDF, PNG, JPG or WEBP file.");
        }
    }

    private void storeCertificate(Long achievementId, MultipartFile file) {
        try {
            String name = file.getOriginalFilename() == null || file.getOriginalFilename().isBlank()
                    ? "certificate" : file.getOriginalFilename();
            certificateStore.save(achievementId, name, file.getContentType(), file.getBytes());
        } catch (java.io.IOException e) {
            throw new BadRequestException("Could not read the certificate file.");
        }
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

        Map<Long, String> certificates = certificateStore.fileNamesForStudent(student.getId());
        dto.setAchievements(achievementRepository.findByStudent_Id(student.getId()).stream()
                .map(achievement -> {
                    AchievementDto achievementDto = toAchievementDto(achievement);
                    String certificateName = certificates.get(achievement.getId());
                    achievementDto.setHasCertificate(certificateName != null);
                    achievementDto.setCertificateName(certificateName);
                    return achievementDto;
                })
                .toList());
        dto.setResumeUploaded(student.isResumeUploaded());

        return dto;
    }

    private AchievementDto toAchievementDto(Achievement achievement) {
        AchievementDto dto = new AchievementDto();
        dto.setId(achievement.getId());
        dto.setType(achievement.getType());
        dto.setTitle(achievement.getTitle());
        dto.setOrg(achievement.getOrg());
        dto.setDetail(achievement.getDetail());
        dto.setEvidenceUrl(achievement.getEvidenceUrl());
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
