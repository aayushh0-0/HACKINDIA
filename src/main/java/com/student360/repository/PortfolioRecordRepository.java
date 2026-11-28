package com.student360.repository;

import com.student360.entity.record.PortfolioRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.NoRepositoryBean;

import java.util.List;

@NoRepositoryBean
public interface PortfolioRecordRepository<T extends PortfolioRecord> extends JpaRepository<T, String> {
    List<T> findAllByOrderByCreatedAtAsc();
    List<T> findByStudentIdOrderByCreatedAtAsc(Long studentId);
}
