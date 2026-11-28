package com.student360.entity.id;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class OpportunitySkillId implements Serializable {

    @Column(name = "opportunity_id")
    private Long opportunityId;

    @Column(name = "skill_id")
    private Long skillId;

    public OpportunitySkillId() {}

    public OpportunitySkillId(Long opportunityId, Long skillId) {
        this.opportunityId = opportunityId;
        this.skillId = skillId;
    }

    public Long getOpportunityId() { return opportunityId; }
    public void setOpportunityId(Long opportunityId) { this.opportunityId = opportunityId; }
    public Long getSkillId() { return skillId; }
    public void setSkillId(Long skillId) { this.skillId = skillId; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof OpportunitySkillId that)) return false;
        return Objects.equals(opportunityId, that.opportunityId) && Objects.equals(skillId, that.skillId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(opportunityId, skillId);
    }
}
