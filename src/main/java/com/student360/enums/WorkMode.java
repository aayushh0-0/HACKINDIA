package com.student360.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum WorkMode {
    ONLINE("Online"),
    ONSITE("Onsite"),
    HYBRID("Hybrid"),
    REMOTE("Remote");

    private final String value;

    WorkMode(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static WorkMode fromValue(String value) {
        for (WorkMode mode : values()) {
            if (mode.value.equals(value)) {
                return mode;
            }
        }
        throw new IllegalArgumentException("Unknown work mode: " + value);
    }
}
