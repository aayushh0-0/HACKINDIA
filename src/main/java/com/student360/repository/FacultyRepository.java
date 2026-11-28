package com.student360.repository;

import com.student360.entity.Faculty;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FacultyRepository extends JpaRepository<Faculty, Long> {
    Optional<Faculty> findByUser_Id(Long userId);
    List<Faculty> findByInstitution_Id(Long institutionId);
}
