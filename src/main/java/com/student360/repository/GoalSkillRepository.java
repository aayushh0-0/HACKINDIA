package com.student360.repository;

import com.student360.entity.GoalSkill;
import com.student360.entity.id.GoalSkillId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GoalSkillRepository extends JpaRepository<GoalSkill, GoalSkillId> {
    List<GoalSkill> findByGoal_Id(Long goalId);
}
