package com.student360.service;

import com.student360.entity.id.ParentStudentId;

import com.student360.dto.RegisterRequest;
import com.student360.entity.Administration;
import com.student360.entity.CareerGoal;
import com.student360.entity.Faculty;
import com.student360.entity.Institution;
import com.student360.entity.Parent;
import com.student360.entity.ParentStudent;
import com.student360.entity.Recruiter;
import com.student360.entity.Student;
import com.student360.entity.User;
import com.student360.enums.CollegeTier;
import com.student360.enums.Gender;
import com.student360.enums.Role;
import com.student360.enums.StudentStatus;
import com.student360.exception.BadRequestException;
import com.student360.exception.ResourceNotFoundException;
import com.student360.repository.AdministrationRepository;
import com.student360.repository.CareerGoalRepository;
import com.student360.repository.FacultyRepository;
import com.student360.repository.InstitutionRepository;
import com.student360.repository.ParentRepository;
import com.student360.repository.ParentStudentRepository;
import com.student360.repository.RecruiterRepository;
import com.student360.repository.StudentRepository;
import com.student360.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final StudentRepository studentRepository;
    private final ParentRepository parentRepository;
    private final FacultyRepository facultyRepository;
    private final RecruiterRepository recruiterRepository;
    private final AdministrationRepository administrationRepository;
    private final InstitutionRepository institutionRepository;
    private final CareerGoalRepository careerGoalRepository;
    private final ParentStudentRepository parentStudentRepository;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            StudentRepository studentRepository,
            ParentRepository parentRepository,
            FacultyRepository facultyRepository,
            RecruiterRepository recruiterRepository,
            AdministrationRepository administrationRepository,
            InstitutionRepository institutionRepository,
            CareerGoalRepository careerGoalRepository,
            ParentStudentRepository parentStudentRepository
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.studentRepository = studentRepository;
        this.parentRepository = parentRepository;
        this.facultyRepository = facultyRepository;
        this.recruiterRepository = recruiterRepository;
        this.administrationRepository = administrationRepository;
        this.institutionRepository = institutionRepository;
        this.careerGoalRepository = careerGoalRepository;
        this.parentStudentRepository = parentStudentRepository;
    }

    @Transactional
    public User register(RegisterRequest request) {
        if (request.getRole() == null) {
            throw new BadRequestException("Role is required");
        }
        if (request.getRole() == Role.RECRUITER) {
            throw new BadRequestException("Recruiter accounts are not available");
        }
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new BadRequestException("Email already exists");
        }

        User user = new User();
        user.setEmail(request.getEmail());
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setName(request.getName());
        user.setPhone(request.getPhone());
        user.setRole(request.getRole());
        user.setActive(true);
        user = userRepository.save(user);

        switch (request.getRole()) {
            case STUDENT -> createStudentProfile(user, request);
            case PARENT -> createParentProfile(user, request);
            case FACULTY -> createFacultyProfile(user, request);
            case RECRUITER -> createRecruiterProfile(user, request);
            case ADMINISTRATION -> createAdministrationProfile(user, request);
        }

        return user;
    }

    private void createStudentProfile(User user, RegisterRequest request) {
        if (request.getGoalId() == null || request.getGoalId().isBlank()) {
            throw new BadRequestException("Career goal is required");
        }

        Student student = new Student();
        student.setUser(user);
        student.setGoal(resolveGoal(request.getGoalId()));
        student.setGender(Gender.UNSPECIFIED);
        student.setStatus(StudentStatus.AT_RISK); // no resume yet, so no skill profile
        student.setStatusNote("Resume not uploaded yet, so the skill profile hasn't been built. Upload a resume to get a skill index.");
        if (request.getInstitution() != null && !request.getInstitution().isBlank()) {
            student.setInstitution(resolveInstitution(request.getInstitution().trim()));
        }
        studentRepository.save(student);
    }

    private void createParentProfile(User user, RegisterRequest request) {
        Parent parent = new Parent();
        parent.setUser(user);
        parent = parentRepository.save(parent);

        // Student360: link the child chosen on the sign-up form straight away.
        if (request.getChildStudentId() != null) {
            Student child = studentRepository.findById(request.getChildStudentId())
                    .orElseThrow(() -> new BadRequestException("Selected student not found"));
            ParentStudent link = new ParentStudent();
            link.setId(new ParentStudentId(parent.getId(), child.getId()));
            link.setParent(parent);
            link.setStudent(child);
            link.setRelation("parent");
            parentStudentRepository.save(link);
        }
    }

    private void createFacultyProfile(User user, RegisterRequest request) {
        Faculty faculty = new Faculty();
        faculty.setUser(user);
        if (request.getInstitution() != null && !request.getInstitution().isBlank()) {
            faculty.setInstitution(resolveInstitution(request.getInstitution().trim()));
        }
        if (request.getDesignation() != null && !request.getDesignation().isBlank()) {
            faculty.setDepartment(request.getDesignation().trim());
        }
        facultyRepository.save(faculty);
    }

    private void createRecruiterProfile(User user, RegisterRequest request) {
        Recruiter recruiter = new Recruiter();
        recruiter.setUser(user);
        if (request.getCompany() != null && !request.getCompany().isBlank()) {
            recruiter.setCompany(request.getCompany().trim());
        }
        recruiterRepository.save(recruiter);
    }

    private void createAdministrationProfile(User user, RegisterRequest request) {
        Administration administration = new Administration();
        administration.setUser(user);
        administration.setInstitutionName(
                request.getInstitution() != null && !request.getInstitution().isBlank()
                        ? request.getInstitution().trim()
                        : null
        );
        administration.setDesignation(request.getDesignation());
        administrationRepository.save(administration);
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

    private Institution resolveInstitution(String name) {
        return institutionRepository.findByName(name)
                .orElseGet(() -> {
                    Institution institution = new Institution();
                    institution.setName(name);
                    institution.setTier(CollegeTier.TIER_3);
                    return institutionRepository.save(institution);
                });
    }
}
