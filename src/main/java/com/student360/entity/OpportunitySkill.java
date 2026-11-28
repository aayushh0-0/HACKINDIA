package com.student360.entity;

import com.student360.entity.id.OpportunitySkillId;
import jakarta.persistence.*;

@Entity
@Table(name = "opportunity_skills")
public class OpportunitySkill {

    @EmbeddedId
    private OpportunitySkillId id = new OpportunitySkillId();

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("opportunityId")
    @JoinColumn(name = "opportunity_id")
    private Opportunity opportunity;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("skillId")
    @JoinColumn(name = "skill_id")
    private Skill skill;

    public OpportunitySkillId getId() { return id; }
    public void setId(OpportunitySkillId id) { this.id = id; }
    public Opportunity getOpportunity() { return opportunity; }
    public void setOpportunity(Opportunity opportunity) { this.opportunity = opportunity; }
    public Skill getSkill() { return skill; }
    public void setSkill(Skill skill) { this.skill = skill; }
}
