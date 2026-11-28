package com.student360.service;

import com.student360.dto.FacultyDto;
import com.student360.entity.Faculty;
import com.student360.entity.Institution;
import com.student360.entity.User;
import com.student360.enums.CollegeTier;
import com.student360.enums.Role;
import com.student360.exception.ForbiddenException;
import com.student360.exception.ResourceNotFoundException;
import com.student360.repository.FacultyRepository;
import com.student360.repository.InstitutionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class FacultyService {

    private final FacultyRepository facultyRepository;
    private final InstitutionRepository institutionRepository;
    private final CurrentUserService currentUserService;

    public FacultyService(
            FacultyRepository facultyRepository,
            InstitutionRepository institutionRepository,
            CurrentUserService currentUserService
    ) {
        this.facultyRepository = facultyRepository;
        this.institutionRepository = institutionRepository;
        this.currentUserService = currentUserService;
    }

    public List<FacultyDto> listFaculty() {
        return facultyRepository.findAll().stream()
                .map(this::toDto)
                .toList();
    }

    public FacultyDto getFaculty(Long id) {
        Faculty faculty = facultyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Faculty not found"));
        return toDto(faculty);
    }

    @Transactional
    public FacultyDto updateOwnProfile(String institutionName, String department) {
        User user = currentUserService.getCurrentUser();
        if (user.getRole() != Role.FACULTY) {
            throw new ForbiddenException("Faculty access required");
        }
        Faculty faculty = facultyRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Faculty profile not found"));

        if (institutionName != null) {
            if (institutionName.isBlank()) {
                faculty.setInstitution(null);
            } else {
                String name = institutionName.trim();
                Institution institution = institutionRepository.findByName(name)
                        .orElseGet(() -> {
                            Institution created = new Institution();
                            created.setName(name);
                            created.setTier(CollegeTier.TIER_3);
                            return institutionRepository.save(created);
                        });
                faculty.setInstitution(institution);
            }
        }
        if (department != null) {
            faculty.setDepartment(department.isBlank() ? null : department.trim());
        }
        return toDto(facultyRepository.save(faculty));
    }

    private FacultyDto toDto(Faculty faculty) {
        return new FacultyDto(
                faculty.getId(),
                faculty.getUser().getName(),
                faculty.getDepartment(),
                faculty.getUser().getEmail(),
                faculty.getUser().getPhone()
        );
    }
}
