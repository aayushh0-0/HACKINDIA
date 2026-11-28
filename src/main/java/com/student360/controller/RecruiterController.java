package com.student360.controller;

import com.student360.dto.UpdateRecruiterRequest;
import com.student360.entity.Recruiter;
import com.student360.service.RecruiterService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/recruiters/me")
public class RecruiterController {

    private final RecruiterService recruiterService;

    public RecruiterController(RecruiterService recruiterService) {
        this.recruiterService = recruiterService;
    }

    @PatchMapping
    public Map<String, String> updateCompany(@RequestBody UpdateRecruiterRequest request) {
        Recruiter recruiter = recruiterService.updateCompany(request.getCompany());
        return Map.of("company", recruiter.getCompany() != null ? recruiter.getCompany() : "");
    }
}
