package com.student360.service;

import com.student360.dto.CalendarEventResponse;
import com.student360.dto.CreateCalendarEventRequest;
import com.student360.exception.GoogleCalendarException;
import jakarta.servlet.http.HttpSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class GoogleCalendarService {

    private static final Logger log = LoggerFactory.getLogger(GoogleCalendarService.class);
    public static final String CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";
    private static final String TOKENS_SESSION_KEY = GoogleCalendarService.class.getName() + ".tokens";
    private static final String STATE_SESSION_KEY = GoogleCalendarService.class.getName() + ".state";
    private static final String TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
    private static final String EVENTS_ENDPOINT = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final Pattern SENSITIVE_JSON_VALUE = Pattern.compile(
            "(?i)(\"(?:access_token|refresh_token|id_token|client_secret|authorization|credential|password|code)\"\\s*:\\s*)\"(?:\\\\.|[^\"\\\\])*\""
    );
    private static final Pattern SENSITIVE_TEXT_VALUE = Pattern.compile(
            "(?i)(access_token|refresh_token|id_token|client_secret|authorization|credential|password|code)(\\s*[:=]\\s*)([^\\s,;\"}]+)"
    );

    private final String clientId;
    private final String clientSecret;
    private final String redirectUri;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public GoogleCalendarService(
            @Value("${google.oauth.client-id:}") String clientId,
            @Value("${google.oauth.client-secret:}") String clientSecret,
            @Value("${google.oauth.redirect-uri}") String redirectUri
    ) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.clientSecret = clientSecret == null ? "" : clientSecret.trim();
        this.redirectUri = redirectUri;
    }

    public String clientId() {
        return clientId;
    }

    public String authorizationUrl(HttpSession session) {
        requireConfiguration();
        String state = UUID.randomUUID().toString();
        session.setAttribute(STATE_SESSION_KEY, state);
        return "https://accounts.google.com/o/oauth2/v2/auth"
                + "?client_id=" + encode(clientId)
                + "&redirect_uri=" + encode(redirectUri)
                + "&response_type=code"
                + "&scope=" + encode(CALENDAR_SCOPE)
                + "&access_type=offline"
                + "&prompt=consent"
                + "&state=" + encode(state);
    }

    public void completeAuthorization(String code, String state, HttpSession session) {
        Object expectedState = session.getAttribute(STATE_SESSION_KEY);
        session.removeAttribute(STATE_SESSION_KEY);
        if (!(expectedState instanceof String expected) || state == null || !expected.equals(state)) {
            throw new GoogleCalendarException(400, "Google authorization state did not match. Please try again.");
        }
        if (code == null || code.isBlank()) {
            throw new GoogleCalendarException(400, "Google did not return an authorization code.");
        }
        requireConfiguration();
        JsonNode response = postForm(TOKEN_ENDPOINT, form(
                "code", code,
                "client_id", clientId,
                "client_secret", clientSecret,
                "redirect_uri", redirectUri,
                "grant_type", "authorization_code"
        ));
        String accessToken = response.path("access_token").asText("");
        if (accessToken.isBlank()) {
            throw new GoogleCalendarException(502, "Google did not return a Calendar access token.");
        }
        String grantedScopes = response.path("scope").asText("");
        if (!Arrays.asList(grantedScopes.split("\\s+")).contains(CALENDAR_SCOPE)) {
            throw new GoogleCalendarException(403, "Please grant Student360 permission to create Calendar events.");
        }
        String refreshToken = response.path("refresh_token").asText("");
        if (refreshToken.isBlank()) {
            StoredTokens previous = tokens(session);
            refreshToken = previous == null ? "" : previous.refreshToken();
        }
        long expiresIn = Math.max(60, response.path("expires_in").asLong(3600));
        session.setAttribute(TOKENS_SESSION_KEY,
                new StoredTokens(accessToken, refreshToken, System.currentTimeMillis() + expiresIn * 1000));
    }

    public boolean isAuthorized(HttpSession session) {
        StoredTokens stored = tokens(session);
        return stored != null && (!stored.accessToken().isBlank() || !stored.refreshToken().isBlank());
    }

    public CalendarEventResponse createMeetEvent(CreateCalendarEventRequest request, HttpSession session) {
        validate(request);
        String accessToken = validAccessToken(session);
        LocalDateTime startTime = LocalDateTime.of(LocalDate.parse(request.date()), LocalTime.parse(request.time()));
        LocalDateTime endTime = startTime.plusMinutes(request.duration());
        ZoneId zone = ZoneId.of(request.timeZone());

        ObjectNode event = JSON.createObjectNode()
                .put("summary", request.title().trim() + " (Student360 mentorship)")
                .put("description", "Mentorship session scheduled on Student360."
                        + (request.notes() == null || request.notes().isBlank() ? "" : "\n\n" + request.notes()));
        event.putObject("start")
                .put("dateTime", startTime.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME))
                .put("timeZone", zone.getId());
        event.putObject("end")
                .put("dateTime", endTime.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME))
                .put("timeZone", zone.getId());
        if (request.studentEmail() != null && !request.studentEmail().isBlank()) {
            event.putArray("attendees").addObject().put("email", request.studentEmail().trim());
        }
        event.putObject("conferenceData").putObject("createRequest")
                .put("requestId", UUID.randomUUID().toString())
                .putObject("conferenceSolutionKey").put("type", "hangoutsMeet");

        JsonNode created = calendarRequest(
                EVENTS_ENDPOINT + "?conferenceDataVersion=1&sendUpdates=all",
                "POST",
                accessToken,
                event.toString()
        );
        String eventId = created.path("id").asText("");
        if (eventId.isBlank()) {
            throw new GoogleCalendarException(502, "Google Calendar created no event ID.");
        }
        for (int attempt = 0; attempt < 5 && created.path("hangoutLink").asText("").isBlank(); attempt++) {
            try {
                Thread.sleep(800);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw new GoogleCalendarException(502, "Interrupted while waiting for Google Meet link creation.");
            }
            created = calendarRequest(
                    EVENTS_ENDPOINT + "/" + encode(eventId) + "?conferenceDataVersion=1",
                    "GET",
                    accessToken,
                    null
            );
        }
        String meetLink = created.path("hangoutLink").asText("");
        if (meetLink.isBlank()) {
            throw new GoogleCalendarException(502, "Google Calendar did not return a Google Meet link.");
        }
        return new CalendarEventResponse(meetLink, eventId);
    }

    private String validAccessToken(HttpSession session) {
        StoredTokens stored = tokens(session);
        if (stored == null) {
            throw new GoogleCalendarException(401, "Authorize Google Calendar before creating an event.");
        }
        if (System.currentTimeMillis() < stored.expiresAt() - 60_000 && !stored.accessToken().isBlank()) {
            return stored.accessToken();
        }
        if (stored.refreshToken().isBlank()) {
            session.removeAttribute(TOKENS_SESSION_KEY);
            throw new GoogleCalendarException(401, "Google Calendar authorization expired. Please authorize again.");
        }
        requireConfiguration();
        JsonNode response = postForm(TOKEN_ENDPOINT, form(
                "client_id", clientId,
                "client_secret", clientSecret,
                "refresh_token", stored.refreshToken(),
                "grant_type", "refresh_token"
        ));
        String accessToken = response.path("access_token").asText("");
        if (accessToken.isBlank()) {
            session.removeAttribute(TOKENS_SESSION_KEY);
            throw new GoogleCalendarException(401, "Google Calendar authorization expired. Please authorize again.");
        }
        long expiresIn = Math.max(60, response.path("expires_in").asLong(3600));
        session.setAttribute(TOKENS_SESSION_KEY,
                new StoredTokens(accessToken, stored.refreshToken(), System.currentTimeMillis() + expiresIn * 1000));
        return accessToken;
    }

    private JsonNode calendarRequest(String url, String method, String accessToken, String body) {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(20))
                .header("Authorization", "Bearer " + accessToken)
                .header("Content-Type", "application/json");
        if ("GET".equals(method)) {
            request.GET();
        } else {
            request.POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
        }
        return send(request.build(), "Google Calendar");
    }

    private JsonNode postForm(String url, String body) {
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(20))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                .build();
        return send(request, "Google OAuth");
    }

    private JsonNode send(HttpRequest request, String provider) {
        HttpResponse<String> response;
        try {
            response = http.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (IOException ex) {
            log.warn("google_http_request_failed provider={} method={} endpoint={}",
                    provider, request.method(), request.uri().getPath(), ex);
            throw new GoogleCalendarException(502, "Could not connect to " + provider + ".");
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            log.warn("google_http_request_interrupted provider={} method={} endpoint={}",
                    provider, request.method(), request.uri().getPath(), ex);
            throw new GoogleCalendarException(502, "Request to " + provider + " was interrupted.");
        }

        JsonNode body = parseResponse(response.body());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            String message = errorMessage(body, provider, response.statusCode());
            String reason = errorReason(body);
            log.warn(
                    "google_api_error provider={} method={} endpoint={} upstream_status={} google_message={} google_reason={} error_body={}",
                    provider,
                    request.method(),
                    request.uri().getPath(),
                    response.statusCode(),
                    message,
                    reason,
                    safeErrorBody(response.body())
            );
            throw new GoogleCalendarException(502, message);
        }
        return body;
    }

    private static JsonNode parseResponse(String responseBody) {
        try {
            JsonNode body = JSON.readTree(responseBody);
            return body == null ? JSON.createObjectNode() : body;
        } catch (RuntimeException ex) {
            return JSON.createObjectNode();
        }
    }

    private static String errorMessage(JsonNode body, String provider, int status) {
        String message = body.path("error_description").asText("");
        JsonNode error = body.path("error");
        if (message.isBlank() && error.isObject()) {
            message = error.path("message").asText("");
        }
        if (message.isBlank() && error.isTextual()) {
            message = error.asText();
        }
        return redactSensitiveText(message.isBlank() ? provider + " returned HTTP " + status : message);
    }

    private static String redactSensitiveText(String value) {
        return SENSITIVE_TEXT_VALUE.matcher(value).replaceAll("$1$2[REDACTED]");
    }

    private static String errorReason(JsonNode body) {
        JsonNode error = body.path("error");
        JsonNode errors = error.path("errors");
        if (errors.isArray()) {
            StringBuilder reasons = new StringBuilder();
            for (JsonNode item : errors) {
                String reason = item.path("reason").asText("");
                if (!reason.isBlank()) {
                    if (!reasons.isEmpty()) reasons.append(',');
                    reasons.append(reason);
                }
            }
            if (!reasons.isEmpty()) return reasons.toString();
        }
        return error.path("status").asText("");
    }

    static String safeErrorBody(String responseBody) {
        try {
            JSON.readTree(responseBody);
        } catch (RuntimeException ex) {
            return "[unparseable error response body omitted]";
        }
        Matcher matcher = SENSITIVE_JSON_VALUE.matcher(responseBody);
        String sanitized = matcher.replaceAll(match -> match.group(1) + "\"[REDACTED]\"");
        int maxLength = 8000;
        return sanitized.length() <= maxLength
                ? sanitized
                : sanitized.substring(0, maxLength) + "[truncated]";
    }

    private void requireConfiguration() {
        if (clientId.isBlank() || clientSecret.isBlank()) {
            throw new GoogleCalendarException(503,
                    "Google Calendar is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server.");
        }
    }

    private static void validate(CreateCalendarEventRequest request) {
        if (request == null || request.title() == null || request.title().isBlank()
                || request.date() == null || request.time() == null
                || request.duration() < 1 || request.duration() > 720
                || request.timeZone() == null || request.timeZone().isBlank()) {
            throw new GoogleCalendarException(400, "Meeting details are incomplete or invalid.");
        }
        try {
            LocalDate.parse(request.date());
            LocalTime.parse(request.time());
            ZoneId.of(request.timeZone());
        } catch (RuntimeException ex) {
            throw new GoogleCalendarException(400, "Meeting date, time, or time zone is invalid.");
        }
    }

    private static String form(String... values) {
        StringBuilder result = new StringBuilder();
        for (int i = 0; i < values.length; i += 2) {
            if (!result.isEmpty()) result.append('&');
            result.append(encode(values[i])).append('=').append(encode(values[i + 1]));
        }
        return result.toString();
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    private static StoredTokens tokens(HttpSession session) {
        Object value = session.getAttribute(TOKENS_SESSION_KEY);
        return value instanceof StoredTokens stored ? stored : null;
    }

    private record StoredTokens(String accessToken, String refreshToken, long expiresAt) {
    }
}
