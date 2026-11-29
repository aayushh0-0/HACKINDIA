package com.student360.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class CocurricularProofStore {

    public record Proof(String fileName, String contentType, byte[] data) {
    }

    private final JdbcTemplate jdbc;

    public CocurricularProofStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void save(String submissionId, String fileName, String contentType, byte[] data) {
        jdbc.update("DELETE FROM cocurricular_proofs WHERE submission_id = ?", submissionId);
        jdbc.update(
                "INSERT INTO cocurricular_proofs (submission_id, file_name, content_type, data) VALUES (?, ?, ?, ?)",
                submissionId, fileName, contentType, data
        );
    }

    public Optional<Proof> find(String submissionId) {
        List<Proof> rows = jdbc.query(
                "SELECT file_name, content_type, data FROM cocurricular_proofs WHERE submission_id = ?",
                (rs, i) -> new Proof(
                        rs.getString("file_name"),
                        rs.getString("content_type"),
                        rs.getBytes("data")
                ),
                submissionId
        );
        return rows.stream().findFirst();
    }
}
