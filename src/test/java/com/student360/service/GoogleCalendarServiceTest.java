package com.student360.service;

import jakarta.servlet.http.HttpSession;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Map;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class GoogleCalendarServiceTest {

    @Test
    void authorizationUrlRequestsCalendarEventsAndKeepsSecretOutOfBrowserUrl() {
        GoogleCalendarService service = new GoogleCalendarService(
                "web-client-id",
                "server-only-secret",
                "http://localhost:8080/api/google/calendar/callback"
        );
        HttpSession session = new MockHttpSession();

        String authorizationUrl = service.authorizationUrl(session);
        Map<String, String> parameters = Arrays.stream(authorizationUrl.substring(authorizationUrl.indexOf('?') + 1).split("&"))
                .map(part -> part.split("=", 2))
                .collect(Collectors.toMap(
                        pair -> URLDecoder.decode(pair[0], StandardCharsets.UTF_8),
                        pair -> URLDecoder.decode(pair[1], StandardCharsets.UTF_8)
                ));

        assertEquals("web-client-id", parameters.get("client_id"));
        assertEquals("https://www.googleapis.com/auth/calendar.events", parameters.get("scope"));
        assertEquals("http://localhost:8080/api/google/calendar/callback", parameters.get("redirect_uri"));
        assertEquals("code", parameters.get("response_type"));
        assertFalse(authorizationUrl.contains("server-only-secret"));
        assertFalse(parameters.get("state").isBlank());
    }

    @Test
    void errorBodyLoggingRedactsCredentialsButPreservesGoogleDiagnosticFields() {
        String responseBody = """
                {"error":{"code":400,"message":"Bad Request","errors":[{"reason":"invalid"}]},
                 "access_token":"access-secret","client_secret":"client-secret"}
                """;

        String safeBody = GoogleCalendarService.safeErrorBody(responseBody);

        assertTrue(safeBody.contains("\"message\":\"Bad Request\""));
        assertTrue(safeBody.contains("\"reason\":\"invalid\""));
        assertTrue(safeBody.contains("[REDACTED]"));
        assertFalse(safeBody.contains("access-secret"));
        assertFalse(safeBody.contains("client-secret"));
    }
}
