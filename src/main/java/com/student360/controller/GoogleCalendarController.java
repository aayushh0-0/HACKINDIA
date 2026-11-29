package com.student360.controller;

import com.student360.dto.CalendarEventResponse;
import com.student360.dto.CalendarEventRequest;
import com.student360.dto.CreateCalendarEventRequest;
import com.student360.exception.GoogleCalendarException;
import com.student360.enums.Role;
import com.student360.service.CurrentUserService;
import com.student360.service.GoogleCalendarService;
import com.student360.service.MeetingService;
import jakarta.servlet.http.HttpSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/google")
public class GoogleCalendarController {

    private static final Logger log = LoggerFactory.getLogger(GoogleCalendarController.class);

    private final GoogleCalendarService googleCalendarService;
    private final CurrentUserService currentUserService;
    private final MeetingService meetingService;

    public GoogleCalendarController(
            GoogleCalendarService googleCalendarService,
            CurrentUserService currentUserService,
            MeetingService meetingService
    ) {
        this.googleCalendarService = googleCalendarService;
        this.currentUserService = currentUserService;
        this.meetingService = meetingService;
    }

    @GetMapping("/config")
    public Map<String, String> config() {
        return Map.of("clientId", googleCalendarService.clientId());
    }

    @PostMapping("/calendar/authorization")
    public Map<String, String> authorization(HttpSession session) {
        currentUserService.requireRole(Role.FACULTY);
        return Map.of("authorizationUrl", googleCalendarService.authorizationUrl(session));
    }

    @GetMapping("/calendar/status")
    public Map<String, Boolean> authorizationStatus(HttpSession session) {
        currentUserService.requireRole(Role.FACULTY);
        return Map.of("authorized", googleCalendarService.isAuthorized(session));
    }

    @GetMapping("/calendar/callback")
    public ResponseEntity<String> callback(
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String error,
            HttpSession session
    ) {
        try {
            googleCalendarService.completeAuthorization(code, state, session);
            return popupResult(true);
        } catch (GoogleCalendarException ex) {
            log.warn("google_oauth_callback_failed status={}", ex.status());
            return popupResult(false);
        }
    }

    @PostMapping("/calendar/events")
    public CalendarEventResponse createEvent(
            @RequestBody CalendarEventRequest request,
            HttpSession session
    ) {
        currentUserService.requireRole(Role.FACULTY);
        if (request == null || request.meetingId() == null) {
            throw new GoogleCalendarException(400, "A saved meeting is required to create a Google Meet link.");
        }
        if (request.timeZone() == null || request.timeZone().isBlank()) {
            throw new GoogleCalendarException(400, "A time zone is required to create a Google Calendar event.");
        }
        CreateCalendarEventRequest details = meetingService.calendarEventDetails(request.meetingId(), request.timeZone());
        return googleCalendarService.createMeetEvent(details, session);
    }

    private static ResponseEntity<String> popupResult(boolean success) {
        String result = success
                ? "window.opener.postMessage({type:'student360-calendar-oauth',success:true},window.location.origin);"
                : "window.opener.postMessage({type:'student360-calendar-oauth',success:false},window.location.origin);";
        String html = "<!doctype html><html><head><meta charset=\"utf-8\"><title>Student360 Google Calendar</title>"
                + "</head><body><p>Google Calendar authorization "
                + (success ? "complete. You can close this window." : "failed. Close this window and try again.")
                + "</p><script>if(window.opener){" + result + "window.close();}</script></body></html>";
        return ResponseEntity.ok().contentType(MediaType.TEXT_HTML).body(html);
    }
}
