package com.student360.repository;

import com.student360.entity.CareerGoal;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CareerGoalRepository extends JpaRepository<CareerGoal, Long> {
    Optional<CareerGoal> findBySlug(String slug);
}
