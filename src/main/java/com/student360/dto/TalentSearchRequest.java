package com.student360.dto;

import java.util.List;

public class TalentSearchRequest {
    private List<String> skills;
    private String mode;
    private String keySkill;

    public List<String> getSkills() { return skills; }
    public void setSkills(List<String> skills) { this.skills = skills; }
    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }
    public String getKeySkill() { return keySkill; }
    public void setKeySkill(String keySkill) { this.keySkill = keySkill; }
}
