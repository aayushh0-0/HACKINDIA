package com.student360.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum StudentStatus {
    ON_TRACK("on-track"),
    NEEDS_ATTENTION("needs-attention"),
    AT_RISK("at-risk");

    private final String value;

    StudentStatus(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static StudentStatus fromValue(String value) {
        for (StudentStatus status : values()) {
            if (status.value.equals(value)) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unknown student status: " + value);
    }
}
