package com.student360.repository;

import com.student360.entity.OpportunitySkill;
import com.student360.entity.id.OpportunitySkillId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OpportunitySkillRepository extends JpaRepository<OpportunitySkill, OpportunitySkillId> {
    List<OpportunitySkill> findByOpportunity_Id(Long opportunityId);
}
