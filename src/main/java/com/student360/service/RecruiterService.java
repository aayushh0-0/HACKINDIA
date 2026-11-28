package com.student360.service;

import com.student360.entity.Recruiter;
import com.student360.entity.User;
import com.student360.enums.Role;
import com.student360.exception.ForbiddenException;
import com.student360.exception.ResourceNotFoundException;
import com.student360.repository.RecruiterRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RecruiterService {

    private final CurrentUserService currentUserService;
    private final RecruiterRepository recruiterRepository;

    public RecruiterService(CurrentUserService currentUserService, RecruiterRepository recruiterRepository) {
        this.currentUserService = currentUserService;
        this.recruiterRepository = recruiterRepository;
    }

    @Transactional
    public Recruiter updateCompany(String company) {
        User user = currentUserService.getCurrentUser();
        if (user.getRole() != Role.RECRUITER) {
            throw new ForbiddenException("Recruiter access required");
        }
        Recruiter recruiter = recruiterRepository.findByUser_Id(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Recruiter profile not found"));
        recruiter.setCompany(company != null && !company.isBlank() ? company.trim() : null);
        return recruiterRepository.save(recruiter);
    }
}
