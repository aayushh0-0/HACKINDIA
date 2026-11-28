package com.student360.service;

import com.student360.dto.InequalityPairDto;
import com.student360.dto.RosterSummaryDto;
import com.student360.dto.StudentSummaryDto;
import com.student360.entity.Student;
import com.student360.enums.Role;
import com.student360.enums.StudentStatus;
import com.student360.repository.ApplicationRepository;
import com.student360.repository.StudentRepository;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class AnalyticsService {

    private final StudentRepository studentRepository;
    private final ApplicationRepository applicationRepository;
    private final CurrentUserService currentUserService;
    private final SkillComputationService skillComputationService;

    public AnalyticsService(
            StudentRepository studentRepository,
            ApplicationRepository applicationRepository,
            CurrentUserService currentUserService,
            SkillComputationService skillComputationService
    ) {
        this.studentRepository = studentRepository;
        this.applicationRepository = applicationRepository;
        this.currentUserService = currentUserService;
        this.skillComputationService = skillComputationService;
    }

    public RosterSummaryDto getRosterSummary() {
        currentUserService.requireRole(Role.FACULTY);
        RosterSummaryDto summary = new RosterSummaryDto();
        if (currentUserService.getCurrentFaculty().getInstitution() == null) {
            return summary;
        }
        List<Student> students = studentRepository.findByInstitution_Id(
                currentUserService.getCurrentFaculty().getInstitution().getId()
        );

        summary.setTotal(students.size());
        summary.setOnTrack(students.stream().filter(s -> s.getStatus() == StudentStatus.ON_TRACK).count());
        summary.setNeedsAttention(students.stream().filter(s -> s.getStatus() == StudentStatus.NEEDS_ATTENTION).count());
        summary.setAtRisk(students.stream().filter(s -> s.getStatus() == StudentStatus.AT_RISK).count());
        return summary;
    }

    public List<InequalityPairDto> getInequalityPairs() {
        currentUserService.requireRole(Role.FACULTY);
        if (currentUserService.getCurrentFaculty().getInstitution() == null) {
            return List.of();
        }
        List<Student> students = studentRepository.findByInstitution_Id(
                currentUserService.getCurrentFaculty().getInstitution().getId()
        );

        Map<Long, List<Student>> byGoal = new HashMap<>();
        for (Student student : students) {
            byGoal.computeIfAbsent(student.getGoal().getId(), key -> new ArrayList<>()).add(student);
        }

        List<InequalityPairDto> pairs = new ArrayList<>();
        for (List<Student> group : byGoal.values()) {
            for (Student low : group) {
                for (Student high : group) {
                    if (low.getId().equals(high.getId())) {
                        continue;
                    }
                    int fitA = skillComputationService.goalFitIndex(low);
                    int fitB = skillComputationService.goalFitIndex(high);
                    long appsLow = applicationRepository.countByStudent_Id(low.getId());
                    long appsHigh = applicationRepository.countByStudent_Id(high.getId());
                    if (Math.abs(fitA - fitB) <= 8 && appsHigh - appsLow >= 4) {
                        InequalityPairDto pair = new InequalityPairDto();
                        pair.setLowStudent(toSummary(low));
                        pair.setHighStudent(toSummary(high));
                        pair.setFitA(fitA);
                        pair.setFitB(fitB);
                        pair.setGap(appsHigh - appsLow);
                        pairs.add(pair);
                    }
                }
            }
        }

        Map<Long, InequalityPairDto> byLow = new HashMap<>();
        for (InequalityPairDto pair : pairs) {
            Long lowId = pair.getLowStudent().getId();
            InequalityPairDto existing = byLow.get(lowId);
            if (existing == null || pair.getGap() > existing.getGap()) {
                byLow.put(lowId, pair);
            }
        }

        return byLow.values().stream()
                .sorted(Comparator.comparingLong(InequalityPairDto::getGap).reversed())
                .limit(4)
                .toList();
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
