package com.student360.entity.id;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
public class GoalSkillId implements Serializable {

    @Column(name = "goal_id")
    private Long goalId;

    @Column(name = "skill_id")
    private Long skillId;

    public GoalSkillId() {}

    public GoalSkillId(Long goalId, Long skillId) {
        this.goalId = goalId;
        this.skillId = skillId;
    }

    public Long getGoalId() { return goalId; }
    public void setGoalId(Long goalId) { this.goalId = goalId; }
    public Long getSkillId() { return skillId; }
    public void setSkillId(Long skillId) { this.skillId = skillId; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof GoalSkillId that)) return false;
        return Objects.equals(goalId, that.goalId) && Objects.equals(skillId, that.skillId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(goalId, skillId);
    }
}
