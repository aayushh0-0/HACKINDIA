package com.student360.entity;

import com.student360.entity.id.GoalSkillId;
import jakarta.persistence.*;

@Entity
@Table(name = "goal_skills")
public class GoalSkill {

    @EmbeddedId
    private GoalSkillId id = new GoalSkillId();

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("goalId")
    @JoinColumn(name = "goal_id")
    private CareerGoal goal;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("skillId")
    @JoinColumn(name = "skill_id")
    private Skill skill;

    @Column(name = "peer_pct", nullable = false)
    private int peerPct;

    public GoalSkillId getId() { return id; }
    public void setId(GoalSkillId id) { this.id = id; }
    public CareerGoal getGoal() { return goal; }
    public void setGoal(CareerGoal goal) { this.goal = goal; }
    public Skill getSkill() { return skill; }
    public void setSkill(Skill skill) { this.skill = skill; }
    public int getPeerPct() { return peerPct; }
    public void setPeerPct(int peerPct) { this.peerPct = peerPct; }
}
