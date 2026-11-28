package com.student360.repository;

import com.student360.entity.ParentStudent;
import com.student360.entity.id.ParentStudentId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ParentStudentRepository extends JpaRepository<ParentStudent, ParentStudentId> {
    List<ParentStudent> findByParent_Id(Long parentId);
    boolean existsById(ParentStudentId id);
    boolean existsByParent_IdAndStudent_Id(Long parentId, Long studentId);
}
