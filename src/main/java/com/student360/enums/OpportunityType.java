package com.student360.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum OpportunityType {
    HACKATHON("hackathon"),
    INTERNSHIP("internship"),
    JOB("job");

    private final String value;

    OpportunityType(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static OpportunityType fromValue(String value) {
        for (OpportunityType type : values()) {
            if (type.value.equals(value)) {
                return type;
            }
        }
        throw new IllegalArgumentException("Unknown opportunity type: " + value);
    }
}
