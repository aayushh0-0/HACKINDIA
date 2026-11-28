package com.student360.dto;

import com.student360.enums.CollegeTier;
import com.student360.enums.StudentStatus;

public class StudentSummaryDto {
    private Long id;
    private String name;
    private String avatarInitials;
    private String goalId;
    private String goalName;
    private String institution;
    private CollegeTier tier;
    private String year;
    private StudentStatus status;
    private int goalFitIndex;
    private long opportunityApplications;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getAvatarInitials() { return avatarInitials; }
    public void setAvatarInitials(String avatarInitials) { this.avatarInitials = avatarInitials; }
    public String getGoalId() { return goalId; }
    public void setGoalId(String goalId) { this.goalId = goalId; }
    public String getGoalName() { return goalName; }
    public void setGoalName(String goalName) { this.goalName = goalName; }
    public String getInstitution() { return institution; }
    public void setInstitution(String institution) { this.institution = institution; }
    public CollegeTier getTier() { return tier; }
    public void setTier(CollegeTier tier) { this.tier = tier; }
    public String getYear() { return year; }
    public void setYear(String year) { this.year = year; }
    public StudentStatus getStatus() { return status; }
    public void setStatus(StudentStatus status) { this.status = status; }
    public int getGoalFitIndex() { return goalFitIndex; }
    public void setGoalFitIndex(int goalFitIndex) { this.goalFitIndex = goalFitIndex; }
    public long getOpportunityApplications() { return opportunityApplications; }
    public void setOpportunityApplications(long opportunityApplications) { this.opportunityApplications = opportunityApplications; }
}
