package com.student360.dto;

public class RequiredSkillDto {
    private Long skillId;
    private String skillName;
    private int peerPct;

    public RequiredSkillDto() {
    }

    public RequiredSkillDto(Long skillId, String skillName, int peerPct) {
        this.skillId = skillId;
        this.skillName = skillName;
        this.peerPct = peerPct;
    }

    public Long getSkillId() { return skillId; }
    public void setSkillId(Long skillId) { this.skillId = skillId; }
    public String getSkillName() { return skillName; }
    public void setSkillName(String skillName) { this.skillName = skillName; }
    public int getPeerPct() { return peerPct; }
    public void setPeerPct(int peerPct) { this.peerPct = peerPct; }
}
