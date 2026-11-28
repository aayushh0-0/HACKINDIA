package com.student360.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Stores achievement certificate files (PDF / image) in the achievement_certificates table.
 * Plain JDBC keeps the file bytes out of the JPA entities, so loading a profile never loads files.
 */
@Repository
public class AchievementCertificateStore {

    public record Certificate(String fileName, String contentType, byte[] data) {
    }

    private final JdbcTemplate jdbc;

    public AchievementCertificateStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void save(Long achievementId, String fileName, String contentType, byte[] data) {
        jdbc.update("DELETE FROM achievement_certificates WHERE achievement_id = ?", achievementId);
        jdbc.update(
                "INSERT INTO achievement_certificates (achievement_id, file_name, content_type, data) VALUES (?, ?, ?, ?)",
                achievementId, fileName, contentType, data
        );
    }

    public Optional<Certificate> find(Long achievementId) {
        List<Certificate> rows = jdbc.query(
                "SELECT file_name, content_type, data FROM achievement_certificates WHERE achievement_id = ?",
                (rs, i) -> new Certificate(rs.getString("file_name"), rs.getString("content_type"), rs.getBytes("data")),
                achievementId
        );
        return rows.stream().findFirst();
    }

    /** achievement id → certificate file name, for every achievement of one student that has a certificate. */
    public Map<Long, String> fileNamesForStudent(Long studentId) {
        Map<Long, String> names = new HashMap<>();
        jdbc.query(
                "SELECT c.achievement_id, c.file_name FROM achievement_certificates c "
                        + "JOIN achievements a ON a.id = c.achievement_id WHERE a.student_id = ?",
                rs -> {
                    names.put(rs.getLong("achievement_id"), rs.getString("file_name"));
                },
                studentId
        );
        return names;
    }
}
