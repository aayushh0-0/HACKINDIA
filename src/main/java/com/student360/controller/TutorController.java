package com.student360.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * AI Tutor proxy. The browser builds the Gemini request (system prompt with the
 * student's goal and skills + chat history); this controller adds the API key,
 * which never leaves the server, and forwards it to Gemini.
 *
 *   GET  /api/tutor/health
 *   POST /api/tutor/chat     (body = Gemini generateContent request JSON)
 */
@RestController
@RequestMapping("/api/tutor")
public class TutorController {

    private static final int MAX_BODY_CHARS = 60_000;

    private final String apiKey;
    private final String model;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public TutorController(
            @Value("${gemini.api-key:}") String apiKey,
            @Value("${gemini.model:gemini-3.5-flash}") String model
    ) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model;
    }

    @GetMapping(value = "/health", produces = MediaType.APPLICATION_JSON_VALUE)
    public String health() {
        return "{\"success\":true,\"model\":\"" + model + "\",\"hasKey\":" + !apiKey.isEmpty() + "}";
    }

    @PostMapping(value = "/chat", consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<String> chat(@RequestBody String geminiRequest) {
        if (apiKey.isEmpty()) {
            return error(HttpStatus.SERVICE_UNAVAILABLE,
                    "AI Tutor is not configured. Set GEMINI_API_KEY and restart the server.");
        }
        if (geminiRequest == null || geminiRequest.isBlank() || geminiRequest.length() > MAX_BODY_CHARS) {
            return error(HttpStatus.BAD_REQUEST, "Message is empty or too long.");
        }
        String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                + URLEncoder.encode(model, StandardCharsets.UTF_8) + ":generateContent";
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(geminiRequest, StandardCharsets.UTF_8))
                .build();
        try {
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() >= 400) {
                return error(HttpStatus.BAD_GATEWAY,
                        "Gemini returned HTTP " + response.statusCode() + ". Check the API key and GEMINI_MODEL.");
            }
            return ResponseEntity.ok(response.body());
        } catch (java.net.http.HttpTimeoutException e) {
            return error(HttpStatus.GATEWAY_TIMEOUT, "Gemini took too long to reply. Please try again.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return error(HttpStatus.SERVICE_UNAVAILABLE, "Request was interrupted.");
        } catch (Exception e) {
            return error(HttpStatus.BAD_GATEWAY, "Could not reach Gemini.");
        }
    }

    private static ResponseEntity<String> error(HttpStatus status, String message) {
        String safe = message.replace("\\", "\\\\").replace("\"", "\\\"");
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON)
                .body("{\"success\":false,\"error\":\"" + safe + "\"}");
    }
}
