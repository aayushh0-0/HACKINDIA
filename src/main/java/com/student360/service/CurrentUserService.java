package com.student360.service;

import com.student360.dto.SessionResponse;
import com.student360.entity.*;
import com.student360.enums.Role;
import com.student360.exception.ForbiddenException;
import com.student360.exception.ResourceNotFoundException;
import com.student360.repository.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class CurrentUserService {

    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final ParentRepository parentRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final FacultyRepository facultyRepository;
    private final RecruiterRepository recruiterRepository;
    private final AdministrationRepository administrationRepository;

    public CurrentUserService(
            UserRepository userRepository,
            StudentRepository studentRepository,
            ParentRepository parentRepository,
            ParentStudentRepository parentStudentRepository,
            FacultyRepository facultyRepository,
            RecruiterRepository recruiterRepository,
            AdministrationRepository administrationRepository
    ) {
        this.userRepository = userRepository;
        this.studentRepository = studentRepository;
        this.parentRepository = parentRepository;
        this.parentStudentRepository = parentStudentRepository;
        this.facultyRepository = facultyRepository;
        this.recruiterRepository = recruiterRepository;
        this.administrationRepository = administrationRepository;
    }

    public User getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ForbiddenException("Not authenticated");
        }
        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    public SessionResponse buildSessionResponse(User user) {
        SessionResponse response = new SessionResponse(
                "Authenticated",
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getPhone(),
                user.getRole()
        );

        switch (user.getRole()) {
            case STUDENT -> studentRepository.findByUser_Id(user.getId())
                    .ifPresent(student -> response.setStudentId(student.getId()));
            case PARENT -> parentRepository.findByUser_Id(user.getId()).ifPresent(parent -> {
                List<Long> childIds = parentStudentRepository.findByParent_Id(parent.getId()).stream()
                        .map(link -> link.getStudent().getId())
                        .toList();
                response.setChildIds(childIds);
            });
            case FACULTY -> facultyRepository.findByUser_Id(user.getId()).ifPresent(faculty -> {
                response.setFacultyId(faculty.getId());
                if (faculty.getInstitution() != null) {
                    response.setInstitution(faculty.getInstitution().getName());
                }
            });
            case RECRUITER -> recruiterRepository.findByUser_Id(user.getId()).ifPresent(recruiter -> {
                response.setRecruiterId(recruiter.getId());
                response.setCompany(recruiter.getCompany());
            });
            case ADMINISTRATION -> administrationRepository.findByUser_Id(user.getId()).ifPresent(admin -> {
                response.setAdministrationId(admin.getId());
                response.setInstitution(admin.getInstitutionName());
            });
        }

        return response;
    }

    public void requireRole(Role... roles) {
        User user = getCurrentUser();
        for (Role role : roles) {
            if (user.getRole() == role) {
                return;
            }
        }
        throw new ForbiddenException("Access denied");
    }

    public Student getCurrentStudent() {
        User user = getCurrentUser();
        if (user.getRole() != Role.STUDENT) {
            throw new ForbiddenException("Student access required");
        }
        return studentRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Student profile not found"));
    }

    public Faculty getCurrentFaculty() {
        User user = getCurrentUser();
        if (user.getRole() != Role.FACULTY) {
            throw new ForbiddenException("Faculty access required");
        }
        return facultyRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Faculty profile not found"));
    }

    public Parent getCurrentParent() {
        User user = getCurrentUser();
        if (user.getRole() != Role.PARENT) {
            throw new ForbiddenException("Parent access required");
        }
        return parentRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Parent profile not found"));
    }
}
