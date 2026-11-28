package com.student360.repository;

import com.student360.entity.Administration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AdministrationRepository extends JpaRepository<Administration, Long> {
    Optional<Administration> findByUser_Id(Long userId);
}
