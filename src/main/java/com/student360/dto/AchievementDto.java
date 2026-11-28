package com.student360.dto;

import com.student360.enums.AchievementType;

public class AchievementDto {
    private Long id;
    private AchievementType type;
    private String title;
    private String org;
    private String detail;
    private String date;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public AchievementType getType() { return type; }
    public void setType(AchievementType type) { this.type = type; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getOrg() { return org; }
    public void setOrg(String org) { this.org = org; }
    public String getDetail() { return detail; }
    public void setDetail(String detail) { this.detail = detail; }
    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }
}
