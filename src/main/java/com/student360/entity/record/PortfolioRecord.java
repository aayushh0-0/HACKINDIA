package com.student360.entity.record;

import jakarta.persistence.Column;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

/**
 * Shared shape of the Student360 record tables (academic submissions,
 * co-curricular activities, notifications, recruitment offers, resume analyses).
 * The id is created by the browser (e.g. "acad-1732700000000"), student_id and
 * status are real columns, and the rest of the record is stored as JSON in payload.
 */
@MappedSuperclass
public abstract class PortfolioRecord {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "student_id", nullable = false)
    private Long studentId;

    @Column(length = 32)
    private String status;

    @JdbcTypeCode(SqlTypes.LONG32VARCHAR)
    @Column(nullable = false, length = Integer.MAX_VALUE)
    private String payload;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getPayload() { return payload; }
    public void setPayload(String payload) { this.payload = payload; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
