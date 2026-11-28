package com.student360.dto;

public class SkillProficiencyDto {
    private String name;
    private int proficiency;

    public SkillProficiencyDto() {
    }

    public SkillProficiencyDto(String name, int proficiency) {
        this.name = name;
        this.proficiency = proficiency;
    }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public int getProficiency() { return proficiency; }
    public void setProficiency(int proficiency) { this.proficiency = proficiency; }
}
