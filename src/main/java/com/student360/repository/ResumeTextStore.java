package com.student360.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/** Keeps the latest resume text of each student (plain JDBC, outside the JPA entities). */
@Repository
public class ResumeTextStore {

    private final JdbcTemplate jdbc;

    public ResumeTextStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void save(Long studentId, String fileName, String text) {
        jdbc.update("DELETE FROM student_resumes WHERE student_id = ?", studentId);
        jdbc.update("INSERT INTO student_resumes (student_id, file_name, resume_text) VALUES (?, ?, ?)",
                studentId, fileName, text);
    }

    public Optional<String> findText(Long studentId) {
        return jdbc.queryForList("SELECT resume_text FROM student_resumes WHERE student_id = ?", String.class, studentId)
                .stream().findFirst();
    }
}
