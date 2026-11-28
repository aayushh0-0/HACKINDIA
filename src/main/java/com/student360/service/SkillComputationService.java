package com.student360.service;

import com.student360.dto.RoadmapDto;
import com.student360.dto.RoadmapRowDto;
import com.student360.entity.GoalSkill;
import com.student360.entity.Student;
import com.student360.entity.StudentSkill;
import com.student360.repository.GoalSkillRepository;
import com.student360.repository.StudentSkillRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class SkillComputationService {

    private final GoalSkillRepository goalSkillRepository;
    private final StudentSkillRepository studentSkillRepository;

    public SkillComputationService(
            GoalSkillRepository goalSkillRepository,
            StudentSkillRepository studentSkillRepository
    ) {
        this.goalSkillRepository = goalSkillRepository;
        this.studentSkillRepository = studentSkillRepository;
    }

    public int goalFitIndex(Student student) {
        List<GoalSkill> required = goalSkillRepository.findByGoal_Id(student.getGoal().getId());
        if (required.isEmpty()) {
            return 0;
        }
        Map<String, Integer> proficiencies = proficiencyMap(student.getId());
        int total = required.stream()
                .mapToInt(gs -> proficiencies.getOrDefault(gs.getSkill().getName(), 0))
                .sum();
        return Math.round((float) total / required.size());
    }

    public int matchScore(Student student, List<String> skillNames) {
        if (skillNames == null || skillNames.isEmpty()) {
            return 0;
        }
        Map<String, Integer> proficiencies = proficiencyMap(student.getId());
        int total = skillNames.stream()
                .mapToInt(name -> proficiencies.getOrDefault(name, 0))
                .sum();
        return Math.round((float) total / skillNames.size());
    }

    public String bandLabel(int pct) {
        if (pct >= 70) {
            return "strong";
        }
        if (pct >= 45) {
            return "moderate";
        }
        return "weak";
    }

    public RoadmapDto buildRoadmap(Student student) {
        List<GoalSkill> required = goalSkillRepository.findByGoal_Id(student.getGoal().getId());
        Map<String, Integer> proficiencies = proficiencyMap(student.getId());

        List<RoadmapRowDto> rows = new ArrayList<>();
        for (GoalSkill goalSkill : required) {
            String skillName = goalSkill.getSkill().getName();
            int current = proficiencies.getOrDefault(skillName, 0);
            int peerPct = goalSkill.getPeerPct();
            rows.add(new RoadmapRowDto(skillName, current, peerPct, peerPct - current));
        }

        rows.sort(Comparator.comparingInt(RoadmapRowDto::getGap).reversed());

        RoadmapDto roadmap = new RoadmapDto();
        roadmap.setRows(rows);
        roadmap.setNextBestSkill(rows.isEmpty() ? null : rows.get(0).getSkill());
        return roadmap;
    }

    public static String initials(String name) {
        if (name == null || name.isBlank()) {
            return "";
        }
        String[] parts = name.trim().split("\\s+");
        StringBuilder builder = new StringBuilder();
        for (int i = 0; i < parts.length && i < 2; i++) {
            builder.append(parts[i].charAt(0));
        }
        return builder.toString().toUpperCase();
    }

    private Map<String, Integer> proficiencyMap(Long studentId) {
        return studentSkillRepository.findByStudent_Id(studentId).stream()
                .collect(Collectors.toMap(
                        ss -> ss.getSkill().getName(),
                        StudentSkill::getProficiency,
                        (a, b) -> a
                ));
    }
}
