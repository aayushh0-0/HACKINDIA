package com.student360.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum OpportunityStatus {
    UPCOMING("upcoming"),
    ONGOING("ongoing"),
    CLOSED("closed");

    private final String value;

    OpportunityStatus(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static OpportunityStatus fromValue(String value) {
        for (OpportunityStatus status : values()) {
            if (status.value.equals(value)) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unknown opportunity status: " + value);
    }
}
