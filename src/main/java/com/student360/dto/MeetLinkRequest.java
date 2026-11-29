package com.student360.dto;

/** The Google Meet link (and Calendar event id) created through Google Calendar for a meeting. */
public record MeetLinkRequest(String meetLink, String calendarEventId) {
}
