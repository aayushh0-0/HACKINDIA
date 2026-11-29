package com.student360.dto;

public record CreateCalendarEventRequest(
        String title,
        String date,
        String time,
        int duration,
        String notes,
        String studentEmail,
        String timeZone
) {
}
