package com.student360.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

/** A student's full conversation with the AI tutor (plain JDBC, outside the JPA entities). */
@Repository
public class TutorChatStore {

    /** role is "user" (the student) or "model" (the tutor), the same names Gemini uses. */
    public record Message(long id, String role, String content, Instant createdAt) {
    }

    private final JdbcTemplate jdbc;

    public TutorChatStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Message> history(Long studentId) {
        return jdbc.query(
                "SELECT id, role, content, created_at FROM tutor_messages WHERE student_id = ? ORDER BY id",
                (rs, i) -> new Message(rs.getLong("id"), rs.getString("role"), rs.getString("content"),
                        rs.getTimestamp("created_at").toInstant()),
                studentId);
    }

    public void add(Long studentId, String role, String content) {
        jdbc.update("INSERT INTO tutor_messages (student_id, role, content) VALUES (?, ?, ?)", studentId, role, content);
    }

    public void clear(Long studentId) {
        jdbc.update("DELETE FROM tutor_messages WHERE student_id = ?", studentId);
    }
}
