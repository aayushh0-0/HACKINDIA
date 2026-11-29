package com.student360.controller;

import com.student360.repository.TutorChatStore;
import com.student360.service.TutorService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * AI Tutor (Gemini). The server builds the whole Gemini request: the student's profile as context
 * plus their complete chat history, so the browser only sends the new question.
 *
 *   GET    /api/tutor/health
 *   GET    /api/tutor/history   the student's conversation, oldest first
 *   POST   /api/tutor/chat      {"message": "..."}  →  {"success": true, "reply": "..."}
 *   DELETE /api/tutor/history   start a new conversation
 */
@RestController
@RequestMapping("/api/tutor")
public class TutorController {

    public record ChatRequest(String message) {
    }

    private final TutorService tutorService;

    public TutorController(TutorService tutorService) {
        this.tutorService = tutorService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("success", true, "model", tutorService.model(), "hasKey", tutorService.configured());
    }

    @GetMapping("/history")
    public List<TutorChatStore.Message> history() {
        return tutorService.history();
    }

    @DeleteMapping("/history")
    public Map<String, Object> clear() {
        tutorService.clearHistory();
        return Map.of("success", true);
    }

    @PostMapping("/chat")
    public ResponseEntity<Map<String, Object>> chat(@RequestBody ChatRequest request) {
        try {
            String reply = tutorService.ask(request == null ? null : request.message());
            return ResponseEntity.ok(Map.of("success", true, "reply", reply));
        } catch (TutorService.TutorException e) {
            return ResponseEntity.status(e.status()).body(Map.of("success", false, "error", e.getMessage()));
        }
    }
}
