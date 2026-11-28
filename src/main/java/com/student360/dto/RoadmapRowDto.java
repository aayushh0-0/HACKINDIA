package com.student360.dto;

public class RoadmapRowDto {
    private String skill;
    private int current;
    private int peerPct;
    private int gap;

    public RoadmapRowDto() {
    }

    public RoadmapRowDto(String skill, int current, int peerPct, int gap) {
        this.skill = skill;
        this.current = current;
        this.peerPct = peerPct;
        this.gap = gap;
    }

    public String getSkill() { return skill; }
    public void setSkill(String skill) { this.skill = skill; }
    public int getCurrent() { return current; }
    public void setCurrent(int current) { this.current = current; }
    public int getPeerPct() { return peerPct; }
    public void setPeerPct(int peerPct) { this.peerPct = peerPct; }
    public int getGap() { return gap; }
    public void setGap(int gap) { this.gap = gap; }
}
