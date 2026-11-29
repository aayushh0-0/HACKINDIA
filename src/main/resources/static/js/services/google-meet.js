/* ============================================================
   Mentorship scheduling with Google Meet.

   When a mentor schedules an ONLINE meeting:
     1. Google asks the mentor (once per session) to let Student360 add
        events to their Google Calendar  (scope: calendar.events).
     2. The meeting is saved in Student360. The server immediately adds a
        notification to the student's dashboard.
     3. A Google Calendar event is created with a Google Meet conference,
        and the student is added as a guest. Google returns the Meet link.
     4. The link is saved on the meeting, so the mentor and the student both
        join the same Google Meet from their Meetings page.

   We do not run any meeting system of our own: the call happens on Google Meet.
   Calendar OAuth and event creation run on the server. The OAuth Client Secret
   and Google access/refresh tokens never leave the backend.
   ============================================================ */
(function (global) {
  "use strict";

  let authorized = null;
  let statusPromise = null;

  /** Loads server-side Calendar authorization state before scheduling is clicked. */
  function preload() {
    if (!statusPromise) {
      statusPromise = global.Api.json("/api/google/calendar/status")
        .then((status) => {
          authorized = status.authorized === true;
          return authorized;
        })
        .catch((err) => {
          statusPromise = null;
          console.warn("[Student360] Could not check Google Calendar authorization:", err);
          throw err;
        });
      statusPromise.catch(() => {});
    }
  }

  /** Opens a same-origin popup for the backend-managed OAuth authorization-code flow. */
  async function ensureToken() {
    preload();
    const popup = authorized === true ? null : global.open("about:blank", "student360-calendar-auth", "popup,width=520,height=680");
    try {
      await statusPromise;
      if (authorized) {
        if (popup) popup.close();
        return;
      }
      if (!popup) {
        throw new Error("The browser blocked the Google authorization popup. Allow popups for this site and try again.");
      }
      const { authorizationUrl } = await global.Api.json("/api/google/calendar/authorization", { method: "POST" });
      await new Promise((resolve, reject) => {
        const timeout = global.setTimeout(() => finish(new Error("Google authorization timed out. Please try again.")), 120000);
        function finish(error) {
          global.removeEventListener("message", onMessage);
          global.clearTimeout(timeout);
          if (error) reject(error);
          else {
            authorized = true;
            resolve();
          }
        }
        function onMessage(event) {
          if (event.origin !== global.location.origin || !event.data || event.data.type !== "student360-calendar-oauth") return;
          if (event.data.success) finish();
          else finish(new Error("Google Calendar authorization failed or was cancelled."));
        }
        global.addEventListener("message", onMessage);
        popup.location.href = authorizationUrl;
      });
    } catch (err) {
      if (popup && !popup.closed) popup.close();
      throw err;
    }
  }

  /** Creates the Calendar event through the backend. Returns { meetLink, eventId }. */
  async function createMeetEvent(meeting) {
    return global.Api.json("/api/google/calendar/events", {
      method: "POST",
      body: JSON.stringify({
        meetingId: meeting.id,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
      }),
    });
  }

  /** Adds a Meet link to a meeting that is already saved. */
  async function addMeetLink(meeting) {
    await ensureToken();
    const { meetLink, eventId } = await createMeetEvent(meeting);
    return global.DB.setMeetLink(meeting.id, meetLink, eventId);
  }

  /**
   * Schedules a mentorship meeting. Call it straight from the mentor's click.
   * Returns the saved meeting. If the Meet link could not be created, the meeting is still saved
   * and `meetError` explains why (the mentor can retry from the meeting card).
   */
  async function schedule(details) {
    const online = (details.mode || "Online") === "Online";
    let meetError = null;
    if (online) {
      try {
        await ensureToken();
      } catch (e) {
        meetError = e.message;
      }
    }
    const saved = await global.DB.scheduleMeeting(details);
    if (online && !meetError) {
      try {
        return await addMeetLink(saved);
      } catch (e) {
        meetError = e.message;
      }
    }
    if (meetError) saved.meetError = meetError;
    return saved;
  }

  /* ---------- helpers shared by the Meetings page and the dashboard ---------- */
  const EARLY_JOIN_MIN = 10;

  function startOf(m) {
    return new Date(`${m.date}T${m.time || "00:00"}:00`);
  }

  /** "upcoming" | "live" (join is open) | "ended" */
  function phase(m, now = new Date()) {
    const start = startOf(m);
    const end = new Date(start.getTime() + (m.duration || 30) * 60000);
    if (now > end) return "ended";
    if (now >= new Date(start.getTime() - EARLY_JOIN_MIN * 60000)) return "live";
    return "upcoming";
  }

  function safeMeetLink(link) {
    return typeof link === "string" && /^https:\/\/meet\.google\.com\/[a-z0-9-]+(\?[\w=&%.-]*)?$/.test(link) ? link : null;
  }

  /** The join button / status shown on a meeting (for the student or the mentor). */
  function joinHtml(m) {
    if (m.status !== "scheduled" || m.mode !== "Online") return "";
    const p = phase(m);
    if (p === "ended") return `<span class="small muted">Session time has passed</span>`;
    const link = safeMeetLink(m.meetLink);
    if (!link) return `<span class="small muted">Meet link not created yet</span>`;
    const icon = `<i data-lucide="video" class="icon" style="width:14px;height:14px;"></i>`;
    if (p === "live") {
      return `<a class="btn btn-primary btn-sm" href="${link}" target="_blank" rel="noopener noreferrer">${icon} Join Google Meet</a>`;
    }
    const opens = new Date(startOf(m).getTime() - EARLY_JOIN_MIN * 60000).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
    return `<button class="btn btn-secondary btn-sm" type="button" disabled title="Opens ${EARLY_JOIN_MIN} minutes before the start">${icon} Join opens ${opens}</button>`;
  }

  global.GoogleMeet = { preload, ensureToken, schedule, addMeetLink, phase, joinHtml, safeMeetLink, startOf };
})(window);
