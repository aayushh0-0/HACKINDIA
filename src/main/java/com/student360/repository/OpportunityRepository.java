package com.student360.repository;

import com.student360.entity.Opportunity;
import com.student360.enums.OpportunityStatus;
import com.student360.enums.OpportunityType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OpportunityRepository extends JpaRepository<Opportunity, Long> {
    List<Opportunity> findByType(OpportunityType type);
    List<Opportunity> findByStatus(OpportunityStatus status);
    List<Opportunity> findByTypeAndStatus(OpportunityType type, OpportunityStatus status);
}
