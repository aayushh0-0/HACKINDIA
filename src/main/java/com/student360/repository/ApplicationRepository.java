package com.student360.repository;

import com.student360.entity.Application;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ApplicationRepository extends JpaRepository<Application, Long> {
    List<Application> findByStudent_Id(Long studentId);
    List<Application> findByOpportunity_Id(Long opportunityId);
    long countByStudent_Id(Long studentId);
    Optional<Application> findByStudent_IdAndOpportunity_Id(Long studentId, Long opportunityId);
    boolean existsByStudent_IdAndOpportunity_Id(Long studentId, Long opportunityId);
}
