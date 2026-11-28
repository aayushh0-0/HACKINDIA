package com.student360.dto;

import java.util.List;

public class RoadmapDto {
    private List<RoadmapRowDto> rows;
    private String nextBestSkill;

    public List<RoadmapRowDto> getRows() { return rows; }
    public void setRows(List<RoadmapRowDto> rows) { this.rows = rows; }
    public String getNextBestSkill() { return nextBestSkill; }
    public void setNextBestSkill(String nextBestSkill) { this.nextBestSkill = nextBestSkill; }
}
