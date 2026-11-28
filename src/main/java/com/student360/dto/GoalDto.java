package com.student360.dto;

import java.util.List;

public class GoalDto {
    private Long id;
    private String slug;
    private String name;
    private String field;
    private String course;
    private String icon;
    private List<RequiredSkillDto> requiredSkills;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getField() { return field; }
    public void setField(String field) { this.field = field; }
    public String getCourse() { return course; }
    public void setCourse(String course) { this.course = course; }
    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }
    public List<RequiredSkillDto> getRequiredSkills() { return requiredSkills; }
    public void setRequiredSkills(List<RequiredSkillDto> requiredSkills) { this.requiredSkills = requiredSkills; }
}
