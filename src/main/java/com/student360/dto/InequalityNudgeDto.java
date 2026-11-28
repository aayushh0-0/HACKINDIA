package com.student360.dto;

/**
 * Opportunity Inequality Detector, student view.
 * Only counts are returned, never the peer's name, because a student must not see other students' data.
 */
public record InequalityNudgeDto(
        boolean flagged,
        int skillIndex,
        long myApplications,
        long peerApplications
) {
}
