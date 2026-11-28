package com.student360.dto;

import java.util.Map;

public class RankedCandidateDto {
    private StudentSummaryDto student;
    private int score;
    private Map<String, Integer> perSkillProficiencies;

    public StudentSummaryDto getStudent() { return student; }
    public void setStudent(StudentSummaryDto student) { this.student = student; }
    public int getScore() { return score; }
    public void setScore(int score) { this.score = score; }
    public Map<String, Integer> getPerSkillProficiencies() { return perSkillProficiencies; }
    public void setPerSkillProficiencies(Map<String, Integer> perSkillProficiencies) { this.perSkillProficiencies = perSkillProficiencies; }
}
