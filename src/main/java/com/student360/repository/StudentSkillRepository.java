package com.student360.repository;

import com.student360.entity.StudentSkill;
import com.student360.entity.id.StudentSkillId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StudentSkillRepository extends JpaRepository<StudentSkill, StudentSkillId> {
    List<StudentSkill> findByStudent_Id(Long studentId);
    Optional<StudentSkill> findByStudent_IdAndSkill_Id(Long studentId, Long skillId);
    void deleteByStudent_IdAndSkill_Id(Long studentId, Long skillId);
}
