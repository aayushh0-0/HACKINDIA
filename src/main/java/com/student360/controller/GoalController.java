package com.student360.controller;

import com.student360.dto.GoalDto;
import com.student360.dto.SkillDto;
import com.student360.service.GoalService;
import com.student360.service.SkillService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
public class GoalController {

    private final GoalService goalService;
    private final SkillService skillService;

    public GoalController(GoalService goalService, SkillService skillService) {
        this.goalService = goalService;
        this.skillService = skillService;
    }

    @GetMapping("/goals")
    public List<GoalDto> listGoals() {
        return goalService.listGoals();
    }

    @GetMapping("/skills")
    public List<SkillDto> listSkills() {
        return skillService.listSkills();
    }
}
