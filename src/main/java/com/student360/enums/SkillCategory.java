package com.student360.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum SkillCategory {
    TECHNICAL("technical"),
    SOFT("soft");

    private final String value;

    SkillCategory(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static SkillCategory fromValue(String value) {
        for (SkillCategory category : values()) {
            if (category.value.equals(value)) {
                return category;
            }
        }
        throw new IllegalArgumentException("Unknown skill category: " + value);
    }
}
