package com.student360.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum AchievementType {
    CERTIFICATE("certificate"),
    HACKATHON("hackathon"),
    COMPETITION("competition"),
    OLYMPIAD("olympiad"),
    MARKS("marks");

    private final String value;

    AchievementType(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static AchievementType fromValue(String value) {
        for (AchievementType type : values()) {
            if (type.value.equals(value)) {
                return type;
            }
        }
        throw new IllegalArgumentException("Unknown achievement type: " + value);
    }
}
