package com.student360.dto;

import com.student360.enums.OpportunityStatus;
import com.student360.enums.OpportunityType;
import com.student360.enums.WorkMode;

import java.util.List;

public class OpportunityDto {
    private Long id;
    private String title;
    private String org;
    private OpportunityType type;
    private WorkMode mode;
    private String location;
    private OpportunityStatus status;
    private String deadline;
    private String reward;
    private String description;
    private List<String> requiredSkills;
    private Integer matchPct;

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
    public String getDeadline() { return deadline; }
    public void setDeadline(String deadline) { this.deadline = deadline; }
    public String getReward() { return reward; }
    public void setReward(String reward) { this.reward = reward; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public List<String> getRequiredSkills() { return requiredSkills; }
    public void setRequiredSkills(List<String> requiredSkills) { this.requiredSkills = requiredSkills; }
    public Integer getMatchPct() { return matchPct; }
    public void setMatchPct(Integer matchPct) { this.matchPct = matchPct; }
}
