/**
 * Student360 — Gemini AI Career Tutor (non-streaming)
 * Uses POST /api/tutor/chat only. API key stays on the server.
 */
(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const API_BASE = "/api/tutor"; // served by the same Spring Boot app
  const STORAGE_KEY = "spp_tutor_chat_v1";
  const REQUEST_TIMEOUT_MS = 40000; // backend gives Gemini 30s

  const session = Nav.initPage({
    page: "tutor",
    title: "AI Career Tutor",
    allowedRoles: ["student"],
  });
  if (!session) return;

  const messagesEl = document.getElementById("tutor-messages");
  const form = document.getElementById("tutor-form");
  const input = document.getElementById("tutor-input");
  const sendBtn = document.getElementById("tutor-send");
  const stopBtn = document.getElementById("tutor-stop");
  const modeLabel = document.getElementById("tutor-mode-label");

  const apiCard = document.querySelector(".tutor-api-card");
  if (apiCard) apiCard.remove();
  if (modeLabel) modeLabel.textContent = " · Gemini AI";
  if (stopBtn) stopBtn.hidden = true;

  let generating = false;
  let abortController = null;

  function getStudent() {
    return DB.getStudent(Session.getViewingStudentId());
  }

  function buildStudentContext() {
    const student = getStudent();
    if (!student) return { note: "Student profile not available." };
    const goal = DB.getGoal(student.goalId);
    return {
      name: student.name,
      education: student.education || {},
      careerGoal: goal ? goal.name : "Not specified",
      skills: (student.skills || []).map((s) => ({
        name: s.name,
        proficiency: s.proficiency,
      })),
    };
  }

  function loadHistory() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveHistory(history) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-40)));
  }

  function renderMarkdown(src) {
    let s = String(src || "");
    s = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    s = s.replace(/```([\s\S]*?)```/g, function (_, code) {
      return '<pre class="tutor-code"><code>' + code.trim() + "</code></pre>";
    });
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/^### (.+)$/gm, "<h4>$1</h4>");
    s = s.replace(/^## (.+)$/gm, "<h3>$1</h3>");
    s = s.replace(/^# (.+)$/gm, "<h3>$1</h3>");
    s = s.replace(/^\s*[-*] (.+)$/gm, "<li>$1</li>");
    s = s.replace(/(?:<li>.*<\/li>\n?)+/g, function (block) {
      return "<ul>" + block + "</ul>";
    });
    s = s.replace(/^\d+\. (.+)$/gm, "<li>$1</li>");
    s = s.replace(/\n\n/g, "</p><p>");
    s = s.replace(/\n/g, "<br>");
    if (!/^</.test(s)) s = "<p>" + s + "</p>";
    return s;
  }

  function appendMessage(role, text, opts) {
    opts = opts || {};
    const div = document.createElement("div");
    div.className = "tutor-msg " + role + (opts.typing ? " typing" : "");
    if (opts.typing) {
      div.textContent = text || "Thinking…";
    } else if (role === "bot") {
      div.innerHTML = renderMarkdown(text);
    } else {
      div.textContent = text;
    }
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
  }

  function setGenerating(on) {
    generating = on;
    if (sendBtn) sendBtn.disabled = on;
    if (input) input.disabled = on;
  }

  function renderHistory() {
    messagesEl.innerHTML = "";
    const history = loadHistory();
    if (!history.length) {
      appendMessage(
        "bot",
        "Hi! I'm your **Student360 AI Tutor** (Gemini). I can help with career planning, subjects, study schedules, projects, skill gaps, internships and placements. What would you like to work on?"
      );
      return;
    }
    history.forEach((m) =>
      appendMessage(m.role === "user" ? "user" : "bot", m.text)
    );
  }

  function renderContext() {
    const mount = document.getElementById("tutor-context");
    const student = getStudent();
    if (!mount || !student) return;
    const goal = DB.getGoal(student.goalId);
    const top =
      (student.skills || [])
        .slice()
        .sort((a, b) => b.proficiency - a.proficiency)
        .slice(0, 3)
        .map((s) => s.name)
        .join(", ") || "—";
    mount.innerHTML =
      '<div class="tutor-chip"><span>Student</span><span>' +
      student.name +
      "</span></div>" +
      '<div class="tutor-chip"><span>Career goal</span><span>' +
      (goal ? goal.name : "Not set") +
      "</span></div>" +
      '<div class="tutor-chip"><span>Top skills</span><span>' +
      top +
      "</span></div>";
  }

  function renderSuggestions() {
    const mount = document.getElementById("tutor-suggestions");
    if (!mount) return;
    const student = getStudent();
    const goal = student && DB.getGoal(student.goalId);
    const g = goal ? goal.name : "my career goal";
    const qs = [
      "What skills should I prioritise for " + g + "?",
      "Give me a weekly study plan for this semester",
      "Suggest 3 portfolio projects for my profile",
      "How should I prepare for internship interviews?",
      "Which certifications fit my skill gaps?",
    ];
    mount.innerHTML = qs
      .map(
        (q) =>
          '<button type="button" class="tutor-suggest-btn" data-q="' +
          q.replace(/"/g, "&quot;") +
          '">' +
          q +
          "</button>"
      )
      .join("");
    mount.querySelectorAll(".tutor-suggest-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (generating) return;
        input.value = btn.getAttribute("data-q") || "";
        form.requestSubmit();
      });
    });
  }

  /**
   * POST /api/tutor/chat with a 40s timeout. Returns reply text or throws Error.
   */
  async function requestChat(message, history) {
    abortController = new AbortController();
    const timer = setTimeout(function () {
      abortController.abort();
    }, REQUEST_TIMEOUT_MS);

    try {
      // The browser builds the Gemini request; the Spring Boot server adds the API key.
      const recent = history
        .slice(-5, -1) // last few turns before this message
        .map(function (item) {
          return (item.role === "user" ? "Student" : "Tutor") + ": " + String(item.text || "").slice(0, 500);
        })
        .join("\n");
      const prompt =
        "You are Student360 AI Tutor, a concise academic and career mentor.\n" +
        "Student profile: " + JSON.stringify(buildStudentContext()) + "\n" +
        "Recent conversation:\n" + (recent || "None") + "\n" +
        "Student question: " + message + "\n\n" +
        "Give a useful, direct, personalized answer. Use short bullet points.";
      const geminiRequest = {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        // Thinking models count reasoning tokens against this limit.
        generationConfig: { maxOutputTokens: 2048, temperature: 0.5 },
      };
      const res = await Api.fetch(API_BASE + "/chat", {
        method: "POST",
        headers: { Accept: "application/json" },
        signal: abortController.signal,
        body: JSON.stringify(geminiRequest),
      });

      let data = null;
      const raw = await res.text();
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch (_) {
        throw new Error(
          res.ok
            ? "Invalid JSON from tutor API."
            : "Tutor API error (" + res.status + "): " + raw.slice(0, 200)
        );
      }

      if (!res.ok || !data || data.success === false) {
        const msg =
          (data && (data.error || data.message)) ||
          "Tutor API failed (" + res.status + ").";
        throw new Error(msg);
      }

      const candidate = data.candidates && data.candidates[0];
      const reply = ((candidate && candidate.content && candidate.content.parts) || [])
        .map(function (part) { return part.text || ""; })
        .join("")
        .trim();
      if (!reply) {
        const reason = (candidate && candidate.finishReason) || (data.promptFeedback && data.promptFeedback.blockReason);
        throw new Error("Empty reply from AI service" + (reason ? " (" + reason + ")" : "") + ".");
      }
      return reply;
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error("Request timed out. Please try again.");
      }
      throw err;
    } finally {
      clearTimeout(timer);
      abortController = null;
    }
  }

  async function handleSend(text) {
    text = String(text || "").trim();
    if (!text || generating) return;

    let history = loadHistory();
    history.push({ role: "user", text: text, at: Date.now() });
    appendMessage("user", text);
    saveHistory(history);
    input.value = "";

    setGenerating(true);
    const loadingEl = appendMessage("bot", "Thinking…", { typing: true });

    try {
      const reply = await requestChat(text, history);
      loadingEl.classList.remove("typing");
      loadingEl.innerHTML = renderMarkdown(reply);
      history = loadHistory();
      history.push({ role: "bot", text: reply, at: Date.now() });
      saveHistory(history);
    } catch (err) {
      const msg =
        (err && err.message) ||
        "Could not reach the AI service. Is the backend running on port 5050?";
      loadingEl.classList.remove("typing");
      loadingEl.className = "tutor-msg bot";
      loadingEl.textContent = "Error: " + msg;
    } finally {
      setGenerating(false);
      input.focus();
      messagesEl.scrollTop = messagesEl.scrollHeight;
      if (window.lucide) lucide.createIcons();
    }
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    handleSend(input.value);
  });

  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  document.getElementById("tutor-clear").addEventListener("click", function () {
    if (generating && abortController) abortController.abort();
    setGenerating(false);
    localStorage.removeItem(STORAGE_KEY);
    renderHistory();
    if (Nav.showToast) Nav.showToast("Chat cleared", "default");
  });

  renderContext();
  renderSuggestions();
  renderHistory();
  if (window.lucide) lucide.createIcons();
})();
