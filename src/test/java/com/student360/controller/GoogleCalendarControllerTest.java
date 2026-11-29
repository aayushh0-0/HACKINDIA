package com.student360.controller;

import com.student360.dto.CalendarEventRequest;
import com.student360.dto.CalendarEventResponse;
import com.student360.dto.CreateCalendarEventRequest;
import com.student360.exception.GoogleCalendarException;
import com.student360.service.CurrentUserService;
import com.student360.service.GoogleCalendarService;
import com.student360.service.MeetingService;
import jakarta.servlet.http.HttpSession;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class GoogleCalendarControllerTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Test
    void acceptsTheFrontendPayloadWithoutDurationAndUsesSavedMeetingDetails() {
        CalendarEventRequest request = JSON.readValue(
                "{\"meetingId\":\"42\",\"timeZone\":\"Asia/Kolkata\"}",
                CalendarEventRequest.class
        );
        GoogleCalendarService calendarService = mock(GoogleCalendarService.class);
        MeetingService meetingService = mock(MeetingService.class);
        CurrentUserService currentUserService = mock(CurrentUserService.class);
        GoogleCalendarController controller = new GoogleCalendarController(
                calendarService, currentUserService, meetingService
        );
        HttpSession session = new MockHttpSession();
        CreateCalendarEventRequest savedMeeting = new CreateCalendarEventRequest(
                "Mentorship", "2026-12-01", "10:00", 45, "", "student@example.com", "Asia/Kolkata"
        );
        CalendarEventResponse expected = new CalendarEventResponse(
                "https://meet.google.com/abc-defg-hij", "event-123"
        );
        when(meetingService.calendarEventDetails(42L, "Asia/Kolkata")).thenReturn(savedMeeting);
        when(calendarService.createMeetEvent(savedMeeting, session)).thenReturn(expected);

        assertEquals(expected, controller.createEvent(request, session));
        verify(calendarService).createMeetEvent(savedMeeting, session);
    }

    @Test
    void rejectsNullMeetingIdWithClearBadRequest() {
        CalendarEventRequest request = JSON.readValue(
                "{\"meetingId\":null,\"timeZone\":\"Asia/Kolkata\"}",
                CalendarEventRequest.class
        );
        GoogleCalendarController controller = new GoogleCalendarController(
                mock(GoogleCalendarService.class),
                mock(CurrentUserService.class),
                mock(MeetingService.class)
        );

        GoogleCalendarException exception = assertThrows(
                GoogleCalendarException.class,
                () -> controller.createEvent(request, new MockHttpSession())
        );

        assertEquals(400, exception.status());
        assertEquals("A saved meeting is required to create a Google Meet link.", exception.getMessage());
    }

    @Test
    void rejectsNullTimeZoneWithClearBadRequest() {
        CalendarEventRequest request = JSON.readValue(
                "{\"meetingId\":\"42\",\"timeZone\":null}",
                CalendarEventRequest.class
        );
        GoogleCalendarController controller = new GoogleCalendarController(
                mock(GoogleCalendarService.class),
                mock(CurrentUserService.class),
                mock(MeetingService.class)
        );

        GoogleCalendarException exception = assertThrows(
                GoogleCalendarException.class,
                () -> controller.createEvent(request, new MockHttpSession())
        );

        assertEquals(400, exception.status());
        assertEquals("A time zone is required to create a Google Calendar event.", exception.getMessage());
    }
}
