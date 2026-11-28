package com.student360.dto;

public class AddSkillRequest {
    private String name;
    private int proficiency;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public int getProficiency() { return proficiency; }
    public void setProficiency(int proficiency) { this.proficiency = proficiency; }
}
