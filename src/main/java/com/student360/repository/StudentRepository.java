package com.student360.repository;

import com.student360.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StudentRepository extends JpaRepository<Student, Long> {
    Optional<Student> findByUser_Id(Long userId);
    Optional<Student> findByUser_EmailIgnoreCase(String email);
    List<Student> findByInstitution_Id(Long institutionId);
    List<Student> findByGoal_Id(Long goalId);
    List<Student> findByMentor_Id(Long mentorId);
}
