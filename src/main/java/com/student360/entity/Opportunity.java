package com.student360.entity;

import com.student360.enums.OpportunityStatus;
import com.student360.enums.OpportunityType;
import com.student360.enums.WorkMode;
import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "opportunities")
public class Opportunity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String org;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private OpportunityType type;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private WorkMode mode;

    private String location;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private OpportunityStatus status;

    private LocalDate deadline;
    private String reward;

    @Column(columnDefinition = "TEXT")
    private String description;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getOrg() { return org; }
    public void setOrg(String org) { this.org = org; }
    public OpportunityType getType() { return type; }
    public void setType(OpportunityType type) { this.type = type; }
    public WorkMode getMode() { return mode; }
    public void setMode(WorkMode mode) { this.mode = mode; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public OpportunityStatus getStatus() { return status; }
    public void setStatus(OpportunityStatus status) { this.status = status; }
    public LocalDate getDeadline() { return deadline; }
    public void setDeadline(LocalDate deadline) { this.deadline = deadline; }
    public String getReward() { return reward; }
    public void setReward(String reward) { this.reward = reward; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
