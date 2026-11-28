package com.student360.service;

import com.student360.dto.RankedCandidateDto;
import com.student360.dto.StudentSummaryDto;
import com.student360.dto.TalentSearchRequest;
import com.student360.dto.TalentSearchResponse;
import com.student360.entity.Student;
import com.student360.enums.CollegeTier;
import com.student360.enums.Role;
import com.student360.repository.ApplicationRepository;
import com.student360.repository.StudentRepository;
import com.student360.repository.StudentSkillRepository;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class TalentSearchService {

    private final StudentRepository studentRepository;
    private final StudentSkillRepository studentSkillRepository;
    private final ApplicationRepository applicationRepository;
    private final CurrentUserService currentUserService;
    private final SkillComputationService skillComputationService;

    public TalentSearchService(
            StudentRepository studentRepository,
            StudentSkillRepository studentSkillRepository,
            ApplicationRepository applicationRepository,
            CurrentUserService currentUserService,
            SkillComputationService skillComputationService
    ) {
        this.studentRepository = studentRepository;
        this.studentSkillRepository = studentSkillRepository;
        this.applicationRepository = applicationRepository;
        this.currentUserService = currentUserService;
        this.skillComputationService = skillComputationService;
    }

    public TalentSearchResponse search(TalentSearchRequest request) {
        currentUserService.requireRole(Role.RECRUITER);

        List<String> skills = request.getSkills();
        if (skills == null || skills.isEmpty()) {
            TalentSearchResponse empty = new TalentSearchResponse();
            empty.setCandidates(List.of());
            empty.setTierInsightCount(0);
            return empty;
        }

        String mode = request.getMode() != null ? request.getMode() : "balanced";
        String keySkill = request.getKeySkill();

        List<RankedCandidateDto> candidates = studentRepository.findAll().stream()
                .map(student -> toRankedCandidate(student, skills, mode, keySkill))
                .sorted(Comparator.comparingInt(RankedCandidateDto::getScore).reversed())
                .limit(20)
                .toList();

        long tierInsightCount = countTierInsights(candidates);

        TalentSearchResponse response = new TalentSearchResponse();
        response.setCandidates(candidates);
        response.setTierInsightCount(tierInsightCount);
        return response;
    }

    private RankedCandidateDto toRankedCandidate(
            Student student,
            List<String> skills,
            String mode,
            String keySkill
    ) {
        int score;
        if ("specialist".equals(mode) && keySkill != null && skills.contains(keySkill)) {
            List<String> others = skills.stream().filter(s -> !s.equals(keySkill)).toList();
            int keyScore = skillComputationService.matchScore(student, List.of(keySkill));
            int otherScore = others.isEmpty()
                    ? keyScore
                    : skillComputationService.matchScore(student, others);
            score = Math.round(keyScore * 0.7f + otherScore * 0.3f);
        } else {
            score = skillComputationService.matchScore(student, skills);
        }

        Map<String, Integer> perSkill = new HashMap<>();
        studentSkillRepository.findByStudent_Id(student.getId()).forEach(ss -> {
            if (skills.contains(ss.getSkill().getName())) {
                perSkill.put(ss.getSkill().getName(), ss.getProficiency());
            }
        });

        RankedCandidateDto dto = new RankedCandidateDto();
        dto.setStudent(toSummary(student));
        dto.setScore(score);
        dto.setPerSkillProficiencies(perSkill);
        return dto;
    }

    private long countTierInsights(List<RankedCandidateDto> candidates) {
        long count = 0;
        for (int i = 0; i < candidates.size(); i++) {
            for (int j = i + 1; j < candidates.size(); j++) {
                RankedCandidateDto a = candidates.get(i);
                RankedCandidateDto b = candidates.get(j);
                if (a.getScore() < b.getScore()
                        && tierRank(a.getStudent().getTier()) > tierRank(b.getStudent().getTier())) {
                    count++;
                }
            }
        }
        return count;
    }

    private int tierRank(CollegeTier tier) {
        if (tier == null) {
            return 2;
        }
        return switch (tier) {
            case TIER_1 -> 1;
            case TIER_2 -> 2;
            case TIER_3 -> 3;
        };
    }

    private StudentSummaryDto toSummary(Student student) {
        StudentSummaryDto dto = new StudentSummaryDto();
        dto.setId(student.getId());
        dto.setName(student.getUser().getName());
        dto.setAvatarInitials(SkillComputationService.initials(student.getUser().getName()));
        dto.setGoalId(student.getGoal().getSlug());
        dto.setGoalName(student.getGoal().getName());
        if (student.getInstitution() != null) {
            dto.setInstitution(student.getInstitution().getName());
            dto.setTier(student.getInstitution().getTier());
        }
        dto.setYear(student.getYear());
        dto.setStatus(student.getStatus());
        dto.setGoalFitIndex(skillComputationService.goalFitIndex(student));
        dto.setOpportunityApplications(applicationRepository.countByStudent_Id(student.getId()));
        return dto;
    }
}
