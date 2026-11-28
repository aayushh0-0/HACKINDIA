package com.student360.controller;

import com.student360.dto.InequalityPairDto;
import com.student360.dto.RosterSummaryDto;
import com.student360.service.AnalyticsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/roster")
    public RosterSummaryDto rosterSummary() {
        return analyticsService.getRosterSummary();
    }

    @GetMapping("/inequality")
    public List<InequalityPairDto> inequalityPairs() {
        return analyticsService.getInequalityPairs();
    }
}
