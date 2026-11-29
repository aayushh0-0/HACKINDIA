package com.student360.service;

import com.student360.dto.RoadmapRowDto;
import com.student360.entity.AcademicScore;
import com.student360.entity.Achievement;
import com.student360.entity.Meeting;
import com.student360.entity.Student;
import com.student360.entity.StudentSkill;
import com.student360.enums.MeetingStatus;
import com.student360.repository.AcademicScoreRepository;
import com.student360.repository.AchievementRepository;
import com.student360.repository.MeetingRepository;
import com.student360.repository.StudentSkillRepository;
import com.student360.repository.TutorChatStore;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Context-aware AI tutor (Gemini).
 *
 * Every question is sent to Gemini together with:
 *   1. a system instruction describing the student, built fresh from the database
 *      (career goal, skills and proficiency, biggest gaps vs. the goal benchmark, at-risk status,
 *      academic scores, achievements, upcoming mentorship meetings), and
 *   2. the student's complete chat history, stored in the tutor_messages table,
 * so the tutor remembers the whole conversation, even after logging out or switching device.
 * The API key stays on the server.
 */
@Service
public class TutorService {

    /** Gemini models accept very long inputs; this only stops a runaway history from growing forever. */
    static final int MAX_HISTORY_CHARS = 400_000;
    static final int MAX_MESSAGE_CHARS = 4_000;

    public static class TutorException extends RuntimeException {
        private final int status;

        public TutorException(int status, String message) {
            super(message);
            this.status = status;
        }

        public int status() { return status; }
    }

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final String apiKey;
    private final String model;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    private final CurrentUserService currentUserService;
    private final TutorChatStore chatStore;
    private final StudentSkillRepository studentSkillRepository;
    private final AcademicScoreRepository academicScoreRepository;
    private final AchievementRepository achievementRepository;
    private final MeetingRepository meetingRepository;
    private final SkillComputationService skillComputationService;

    public TutorService(
            @Value("${gemini.api-key:}") String apiKey,
            @Value("${gemini.model:gemini-3.5-flash}") String model,
            CurrentUserService currentUserService,
            TutorChatStore chatStore,
            StudentSkillRepository studentSkillRepository,
            AcademicScoreRepository academicScoreRepository,
            AchievementRepository achievementRepository,
            MeetingRepository meetingRepository,
            SkillComputationService skillComputationService
    ) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model;
        this.currentUserService = currentUserService;
        this.chatStore = chatStore;
        this.studentSkillRepository = studentSkillRepository;
        this.academicScoreRepository = academicScoreRepository;
        this.achievementRepository = achievementRepository;
        this.meetingRepository = meetingRepository;
        this.skillComputationService = skillComputationService;
    }

    public boolean configured() { return !apiKey.isEmpty(); }

    public String model() { return model; }

    public List<TutorChatStore.Message> history() {
        return chatStore.history(currentUserService.getCurrentStudent().getId());
    }

    public void clearHistory() {
        chatStore.clear(currentUserService.getCurrentStudent().getId());
    }

    /** Asks Gemini and saves the question and answer to the history. Returns the answer. */
    @Transactional
    public String ask(String message) {
        String question = message == null ? "" : message.trim();
        if (question.isEmpty()) throw new TutorException(400, "Please type a question.");
        if (question.length() > MAX_MESSAGE_CHARS) {
            throw new TutorException(400, "Please keep your question under " + MAX_MESSAGE_CHARS + " characters.");
        }
        if (!configured()) {
            throw new TutorException(503, "AI Tutor is not configured. Set GEMINI_API_KEY and restart the server.");
        }

        Student student = currentUserService.getCurrentStudent();
        List<TutorChatStore.Message> history = trimmed(chatStore.history(student.getId()));

        ObjectNode request = JSON.createObjectNode();
        request.putObject("systemInstruction").putArray("parts").addObject().put("text", systemInstruction(student));
        ArrayNode contents = request.putArray("contents");
        for (TutorChatStore.Message m : history) {
            ObjectNode turn = contents.addObject();
            turn.put("role", "model".equals(m.role()) ? "model" : "user");
            turn.putArray("parts").addObject().put("text", m.content());
        }
        ObjectNode current = contents.addObject();
        current.put("role", "user");
        current.putArray("parts").addObject().put("text", question);
        ObjectNode config = request.putObject("generationConfig");
        config.put("maxOutputTokens", 2048); // thinking models count reasoning tokens against this limit
        config.put("temperature", 0.5);

        String reply = callGemini(JSON.writeValueAsString(request));

        // Saved only after a successful reply, so the history always alternates question/answer.
        chatStore.add(student.getId(), "user", question);
        chatStore.add(student.getId(), "model", reply);
        return reply;
    }

    /** Keeps the most recent messages that fit, always starting with a student question. */
    static List<TutorChatStore.Message> trimmed(List<TutorChatStore.Message> all) {
        int total = 0;
        int start = all.size();
        while (start > 0 && total + all.get(start - 1).content().length() <= MAX_HISTORY_CHARS) {
            total += all.get(start - 1).content().length();
            start--;
        }
        while (start < all.size() && !"user".equals(all.get(start).role())) start++;
        return all.subList(start, all.size());
    }

    private String callGemini(String body) {
        String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                + URLEncoder.encode(model, StandardCharsets.UTF_8) + ":generateContent";
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(45))
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                .build();
        HttpResponse<String> response;
        try {
            response = http.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (java.net.http.HttpTimeoutException e) {
            throw new TutorException(504, "Gemini took too long to reply. Please try again.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new TutorException(503, "Request was interrupted.");
        } catch (Exception e) {
            throw new TutorException(502, "Could not reach Gemini.");
        }
        if (response.statusCode() >= 400) {
            throw new TutorException(502, "Gemini returned HTTP " + response.statusCode()
                    + ". Check the API key and GEMINI_MODEL.");
        }
        JsonNode root = JSON.readTree(response.body());
        JsonNode candidate = root.path("candidates").path(0);
        StringBuilder text = new StringBuilder();
        for (JsonNode part : candidate.path("content").path("parts")) {
            if (!part.path("thought").asBoolean(false)) text.append(part.path("text").asString(""));
        }
        String reply = text.toString().trim();
        if (reply.isEmpty()) {
            String reason = candidate.path("finishReason").asString(root.path("promptFeedback").path("blockReason").asString(""));
            throw new TutorException(502, "Empty reply from Gemini" + (reason.isEmpty() ? "" : " (" + reason + ")") + ".");
        }
        return reply;
    }

    /** What the tutor knows about the student, rebuilt from the database for every question. */
    String systemInstruction(Student student) {
        StringBuilder s = new StringBuilder();
        s.append("You are the Student360 AI Tutor, a friendly, concise academic and career mentor for one student.\n")
                .append("Use the student profile below to personalise every answer, and use the earlier messages of this ")
                .append("conversation: refer back to what was already discussed instead of repeating it. ")
                .append("Answer directly with short bullet points and concrete next steps. ")
                .append("If the profile does not contain something, say so rather than guessing.\n\n");

        s.append("STUDENT PROFILE (from Student360, today is ").append(LocalDate.now()).append(")\n");
        s.append("Name: ").append(student.getUser().getName()).append('\n');
        if (student.getCourse() != null) s.append("Course: ").append(student.getCourse()).append('\n');
        if (student.getYear() != null) s.append("Year: ").append(student.getYear()).append('\n');
        if (student.getEducationLevel() != null) s.append("Education level: ").append(student.getEducationLevel()).append('\n');
        if (student.getInstitution() != null) s.append("Institution: ").append(student.getInstitution().getName()).append('\n');
        s.append("Career goal: ").append(student.getGoal().getName()).append('\n');

        if (!student.isResumeUploaded()) {
            s.append("Resume: not uploaded yet, so no skill profile has been built. Encourage uploading it on the Profile page.\n");
        } else {
            int index = skillComputationService.goalFitIndex(student);
            s.append("Skill Index (fit for the goal): ").append(index).append("% (")
                    .append(skillComputationService.bandLabel(index)).append(")\n");
        }
        s.append("Status: ").append(student.getStatus().name().replace('_', ' '));
        if (student.getStatusNote() != null) s.append(" - ").append(student.getStatusNote());
        s.append('\n');

        List<StudentSkill> skills = new ArrayList<>(studentSkillRepository.findByStudent_Id(student.getId()));
        skills.sort(Comparator.comparingInt(StudentSkill::getProficiency).reversed());
        s.append("Skills (proficiency 0-100, calculated from resume evidence and achievement proof): ");
        if (skills.isEmpty()) s.append("none yet");
        for (int i = 0; i < skills.size(); i++) {
            if (i > 0) s.append(", ");
            s.append(skills.get(i).getSkill().getName()).append(' ').append(skills.get(i).getProficiency());
        }
        s.append('\n');

        List<RoadmapRowDto> gaps = skillComputationService.buildRoadmap(student).getRows().stream()
                .filter(r -> r.getGap() > 0).limit(5).toList();
        if (!gaps.isEmpty()) {
            s.append("Biggest gaps vs. the goal benchmark (current vs. benchmark): ");
            for (int i = 0; i < gaps.size(); i++) {
                RoadmapRowDto r = gaps.get(i);
                if (i > 0) s.append(", ");
                s.append(r.getSkill()).append(' ').append(r.getCurrent()).append(" vs ").append(r.getPeerPct());
            }
            s.append('\n');
        }

        List<AcademicScore> scores = academicScoreRepository.findByStudent_Id(student.getId());
        if (!scores.isEmpty()) {
            s.append("Academic scores: ");
            for (int i = 0; i < scores.size(); i++) {
                if (i > 0) s.append(", ");
                s.append(scores.get(i).getSubject()).append(' ').append(scores.get(i).getScore()).append('%');
            }
            s.append('\n');
        }

        List<Achievement> achievements = achievementRepository.findByStudent_Id(student.getId());
        if (!achievements.isEmpty()) {
            s.append("Achievements: ");
            for (int i = 0; i < Math.min(10, achievements.size()); i++) {
                if (i > 0) s.append("; ");
                Achievement a = achievements.get(i);
                s.append(a.getTitle());
                if (a.getOrg() != null && !a.getOrg().isBlank() && !"—".equals(a.getOrg())) s.append(" (").append(a.getOrg()).append(')');
            }
            s.append('\n');
        }

        List<Meeting> upcoming = meetingRepository.findByStudent_IdAndStatus(student.getId(), MeetingStatus.SCHEDULED).stream()
                .filter(m -> !m.getMeetingDate().isBefore(LocalDate.now()))
                .sorted(Comparator.comparing(Meeting::getMeetingDate).thenComparing(Meeting::getMeetingTime))
                .limit(3).toList();
        if (!upcoming.isEmpty()) {
            s.append("Upcoming mentorship meetings: ");
            for (int i = 0; i < upcoming.size(); i++) {
                Meeting m = upcoming.get(i);
                if (i > 0) s.append("; ");
                s.append('"').append(m.getTitle()).append("\" with ").append(m.getFaculty().getUser().getName())
                        .append(" on ").append(m.getMeetingDate()).append(' ').append(m.getMeetingTime());
            }
            s.append('\n');
        }
        return s.toString();
    }
}
