package com.student360.service;

import com.student360.dto.ApplicationDto;
import com.student360.dto.OpportunityDto;
import com.student360.entity.Application;
import com.student360.entity.Opportunity;
import com.student360.entity.Student;
import com.student360.entity.User;
import com.student360.enums.ApplicationStatus;
import com.student360.enums.OpportunityStatus;
import com.student360.enums.OpportunityType;
import com.student360.enums.Role;
import com.student360.exception.BadRequestException;
import com.student360.exception.ForbiddenException;
import com.student360.exception.ResourceNotFoundException;
import com.student360.repository.ApplicationRepository;
import com.student360.repository.OpportunityRepository;
import com.student360.repository.OpportunitySkillRepository;
import com.student360.repository.StudentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class OpportunityService {

    private final OpportunityRepository opportunityRepository;
    private final OpportunitySkillRepository opportunitySkillRepository;
    private final ApplicationRepository applicationRepository;
    private final StudentRepository studentRepository;
    private final CurrentUserService currentUserService;
    private final SkillComputationService skillComputationService;

    public OpportunityService(
            OpportunityRepository opportunityRepository,
            OpportunitySkillRepository opportunitySkillRepository,
            ApplicationRepository applicationRepository,
            StudentRepository studentRepository,
            CurrentUserService currentUserService,
            SkillComputationService skillComputationService
    ) {
        this.opportunityRepository = opportunityRepository;
        this.opportunitySkillRepository = opportunitySkillRepository;
        this.applicationRepository = applicationRepository;
        this.studentRepository = studentRepository;
        this.currentUserService = currentUserService;
        this.skillComputationService = skillComputationService;
    }

    public List<OpportunityDto> listOpportunities(Long studentId, String type, String status) {
        List<Opportunity> opportunities = opportunityRepository.findAll();

        if (type != null && !type.isBlank()) {
            OpportunityType opportunityType = OpportunityType.fromValue(type);
            if (status != null && !status.isBlank()) {
                opportunities = opportunityRepository.findByTypeAndStatus(
                        opportunityType,
                        OpportunityStatus.fromValue(status)
                );
            } else {
                opportunities = opportunityRepository.findByType(opportunityType);
            }
        } else if (status != null && !status.isBlank()) {
            opportunities = opportunityRepository.findByStatus(OpportunityStatus.fromValue(status));
        }

        Student matchStudent = resolveMatchStudent(studentId);

        return opportunities.stream()
                .map(opportunity -> toDto(opportunity, matchStudent))
                .toList();
    }

    @Transactional
    public ApplicationDto apply(Long opportunityId) {
        currentUserService.requireRole(Role.STUDENT);
        Student student = currentUserService.getCurrentStudent();
        Opportunity opportunity = opportunityRepository.findById(opportunityId)
                .orElseThrow(() -> new ResourceNotFoundException("Opportunity not found"));

        if (applicationRepository.existsByStudent_IdAndOpportunity_Id(student.getId(), opportunityId)) {
            throw new BadRequestException("Already applied to this opportunity");
        }

        Application application = new Application();
        application.setStudent(student);
        application.setOpportunity(opportunity);
        application.setStatus(ApplicationStatus.APPLIED);
        application = applicationRepository.save(application);

        return toApplicationDto(application);
    }

    private Student resolveMatchStudent(Long studentId) {
        if (studentId != null) {
            return studentRepository.findById(studentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
        }

        User user = currentUserService.getCurrentUser();
        if (user.getRole() == Role.STUDENT) {
            return currentUserService.getCurrentStudent();
        }
        return null;
    }

    private OpportunityDto toDto(Opportunity opportunity, Student matchStudent) {
        List<String> requiredSkills = opportunitySkillRepository.findByOpportunity_Id(opportunity.getId()).stream()
                .map(os -> os.getSkill().getName())
                .toList();

        OpportunityDto dto = new OpportunityDto();
        dto.setId(opportunity.getId());
        dto.setTitle(opportunity.getTitle());
        dto.setOrg(opportunity.getOrg());
        dto.setType(opportunity.getType());
        dto.setMode(opportunity.getMode());
        dto.setLocation(opportunity.getLocation());
        dto.setStatus(opportunity.getStatus());
        if (opportunity.getDeadline() != null) {
            dto.setDeadline(opportunity.getDeadline().toString());
        }
        dto.setReward(opportunity.getReward());
        dto.setDescription(opportunity.getDescription());
        dto.setRequiredSkills(requiredSkills);

        if (matchStudent != null) {
            dto.setMatchPct(skillComputationService.matchScore(matchStudent, requiredSkills));
        }

        return dto;
    }

    private ApplicationDto toApplicationDto(Application application) {
        ApplicationDto dto = new ApplicationDto();
        dto.setId(application.getId());
        dto.setStudentId(application.getStudent().getId());
        dto.setOpportunityId(application.getOpportunity().getId());
        dto.setStatus(application.getStatus());
        dto.setAppliedAt(application.getAppliedAt().toString());
        return dto;
    }
}
