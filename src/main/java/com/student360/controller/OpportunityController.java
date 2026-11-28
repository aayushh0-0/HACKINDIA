package com.student360.controller;

import com.student360.dto.ApplicationDto;
import com.student360.dto.OpportunityDto;
import com.student360.service.OpportunityService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/opportunities")
public class OpportunityController {

    private final OpportunityService opportunityService;

    public OpportunityController(OpportunityService opportunityService) {
        this.opportunityService = opportunityService;
    }

    @GetMapping
    public List<OpportunityDto> listOpportunities(
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String status
    ) {
        return opportunityService.listOpportunities(studentId, type, status);
    }

    @PostMapping("/{id}/apply")
    public ApplicationDto apply(@PathVariable Long id) {
        return opportunityService.apply(id);
    }
}
