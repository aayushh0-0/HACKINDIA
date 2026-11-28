package com.student360.repository;

import com.student360.entity.AcademicScore;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AcademicScoreRepository extends JpaRepository<AcademicScore, Long> {
    List<AcademicScore> findByStudent_Id(Long studentId);
}
