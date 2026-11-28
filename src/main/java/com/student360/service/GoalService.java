package com.student360.service;

import com.student360.dto.GoalDto;
import com.student360.dto.RequiredSkillDto;
import com.student360.entity.CareerGoal;
import com.student360.entity.GoalSkill;
import com.student360.repository.CareerGoalRepository;
import com.student360.repository.GoalSkillRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class GoalService {

    private final CareerGoalRepository careerGoalRepository;
    private final GoalSkillRepository goalSkillRepository;

    public GoalService(CareerGoalRepository careerGoalRepository, GoalSkillRepository goalSkillRepository) {
        this.careerGoalRepository = careerGoalRepository;
        this.goalSkillRepository = goalSkillRepository;
    }

    public List<GoalDto> listGoals() {
        return careerGoalRepository.findAll().stream()
                .map(this::toDto)
                .toList();
    }

    public GoalDto getGoal(Long id) {
        CareerGoal goal = careerGoalRepository.findById(id)
                .orElseThrow(() -> new com.student360.exception.ResourceNotFoundException("Goal not found"));
        return toDto(goal);
    }

    public GoalDto getGoalBySlug(String slug) {
        CareerGoal goal = careerGoalRepository.findBySlug(slug)
                .orElseThrow(() -> new com.student360.exception.ResourceNotFoundException("Goal not found"));
        return toDto(goal);
    }

    private GoalDto toDto(CareerGoal goal) {
        List<RequiredSkillDto> requiredSkills = goalSkillRepository.findByGoal_Id(goal.getId()).stream()
                .map(gs -> new RequiredSkillDto(
                        gs.getSkill().getId(),
                        gs.getSkill().getName(),
                        gs.getPeerPct()
                ))
                .toList();

        GoalDto dto = new GoalDto();
        dto.setId(goal.getId());
        dto.setSlug(goal.getSlug());
        dto.setName(goal.getName());
        dto.setField(goal.getField());
        dto.setCourse(goal.getDefaultCourse());
        dto.setIcon(goal.getIcon());
        dto.setRequiredSkills(requiredSkills);
        return dto;
    }
}
