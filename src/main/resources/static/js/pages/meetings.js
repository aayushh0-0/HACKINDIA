(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "meetings",
    title: "Meetings",
    allowedRoles: ["student", "parent", "faculty"],
  });
  if (!session) return;

  const isFaculty = session.role === "faculty";
  const switcherMount = document.getElementById("switcher-mount");
  const bookingMount = document.getElementById("booking-mount");
  const filterMount = document.getElementById("filter-mount");
  const studentFilterEl = document.getElementById("student-filter");
  const listMount = document.getElementById("meetings-list");

  let statusFilter = "all";
  let studentFilter = "all";

  const STATUS_STYLE = {
    scheduled: { label: "Scheduled", tag: "tag-accent", icon: "calendar-clock" },
    completed: { label: "Completed", tag: "tag-success", icon: "check-circle-2" },
    cancelled: { label: "Cancelled", tag: "tag-danger", icon: "ban" },
  };

  function fmtDate(iso, time) {
    const d = new Date(`${iso}T${time || "00:00"}`);
    return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  }
  function fmtTime(time) {
    if (!time) return "";
    const [h, m] = time.split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${period}`;
  }
  function addMinutes(time, minutes) {
    const [h, m] = time.split(":").map(Number);
    const total = h * 60 + m + minutes;
    const wrapped = ((total % 1440) + 1440) % 1440;
    return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
  }
  function fmtTimeRange(time, duration) {
    if (!time) return "";
    const mins = duration || 30;
    const end = addMinutes(time, mins);
    return `${fmtTime(time)} – ${fmtTime(end)} (${mins} min)`;
  }

  /* ---------- faculty: booking form ---------- */
  function renderBookingForm() {
    if (!isFaculty) {
      bookingMount.innerHTML = "";
      return;
    }
    const students = DB.getAllStudents();
    const today = new Date().toISOString().slice(0, 10);
    bookingMount.innerHTML = `
      <div class="card card-pad">
        <div class="section-heading"><h3><i data-lucide="calendar-plus" class="icon"></i> Book a mentorship meeting</h3></div>
        <div class="field-row">
          <div class="field">
            <label for="mt-student">Student</label>
            <select id="mt-student">
              ${students.map((s) => `<option value="${s.id}">${s.name} — ${DB.getGoal(s.goalId).name}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="mt-mode">Mode</label>
            <select id="mt-mode">
              <option>Online</option>
              <option>In-person</option>
            </select>
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label for="mt-date">Date</label><input type="date" id="mt-date" min="${today}" value="${today}" /></div>
          <div class="field"><label for="mt-time">Time</label><input type="time" id="mt-time" value="10:00" /></div>
          <div class="field"><label for="mt-duration">Duration</label>
            <select id="mt-duration">
              <option value="15">15 min</option>
              <option value="30" selected>30 min</option>
              <option value="45">45 min</option>
              <option value="60">60 min</option>
            </select>
          </div>
        </div>
        <div class="field"><label for="mt-title">Agenda / Title</label><input type="text" id="mt-title" placeholder="e.g. Discuss Statistics & ML gap" /></div>
        <div class="field"><label for="mt-notes">Notes (optional)</label><textarea id="mt-notes" rows="2" placeholder="What should this session cover?"></textarea></div>
        <button class="btn btn-primary" id="mt-submit"><i data-lucide="calendar-plus" class="icon" style="width:15px;height:15px;"></i> Schedule Meeting</button>
      </div>`;

    document.getElementById("mt-submit").addEventListener("click", () => {
      const studentId = document.getElementById("mt-student").value;
      const title = document.getElementById("mt-title").value.trim();
      const date = document.getElementById("mt-date").value;
      const time = document.getElementById("mt-time").value;
      if (!title || !date || !time) {
        Nav.showToast("Please fill in the title, date and time.", "error");
        return;
      }
      DB.addMeeting({
        studentId,
        facultyName: session.name,
        title,
        date,
        time,
        duration: parseInt(document.getElementById("mt-duration").value, 10) || 30,
        mode: document.getElementById("mt-mode").value,
        notes: document.getElementById("mt-notes").value.trim(),
      });
      const student = DB.getStudent(studentId);
      Nav.showToast(`Meeting scheduled with ${student ? student.name : "student"}.`, "success");
      renderBookingForm();
      renderStudentFilterOptions();
      renderList();
    });

    if (window.lucide) lucide.createIcons();
  }

  /* ---------- filters ---------- */
  function renderFilterChips() {
    const options = ["all", "scheduled", "completed", "cancelled"];
    filterMount.innerHTML = options
      .map(
        (o) =>
          `<button class="chip status-chip ${o === statusFilter ? "active" : ""}" data-status="${o}">${o === "all" ? "All" : STATUS_STYLE[o].label}</button>`
      )
      .join("");
    filterMount.querySelectorAll(".status-chip").forEach((btn) =>
      btn.addEventListener("click", () => {
        statusFilter = btn.dataset.status;
        renderFilterChips();
        renderList();
      })
    );
  }

  function renderStudentFilterOptions() {
    if (!isFaculty) {
      studentFilterEl.style.display = "none";
      return;
    }
    studentFilterEl.style.display = "inline-block";
    const students = DB.getAllStudents();
    studentFilterEl.innerHTML =
      `<option value="all">All students</option>` +
      students.map((s) => `<option value="${s.id}" ${s.id === studentFilter ? "selected" : ""}>${s.name}</option>`).join("");
    studentFilterEl.onchange = (e) => {
      studentFilter = e.target.value;
      renderList();
    };
  }

  /* ---------- list ---------- */
  function scopedStudentIds() {
    if (session.role === "student") return [session.studentId];
    if (session.role === "parent") return [session.childId];
    return null; // faculty sees everyone, narrowed by studentFilter
  }

  function renderList() {
    let meetings = DB.getAllMeetings();
    const scope = scopedStudentIds();
    if (scope) meetings = meetings.filter((m) => scope.includes(m.studentId));
    if (isFaculty && studentFilter !== "all") meetings = meetings.filter((m) => m.studentId === studentFilter);
    if (statusFilter !== "all") meetings = meetings.filter((m) => m.status === statusFilter);

    meetings = meetings.slice().sort((a, b) => {
      const aScheduled = a.status === "scheduled";
      const bScheduled = b.status === "scheduled";
      if (aScheduled !== bScheduled) return aScheduled ? -1 : 1;
      const aTime = new Date(`${a.date}T${a.time || "00:00"}`).getTime();
      const bTime = new Date(`${b.date}T${b.time || "00:00"}`).getTime();
      return aScheduled ? aTime - bTime : bTime - aTime;
    });

    if (!meetings.length) {
      listMount.innerHTML = `<div class="empty-state"><i data-lucide="calendar-x" class="icon"></i><p>No meetings match these filters.</p></div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }

    listMount.innerHTML = meetings
      .map((m, i) => {
        const student = DB.getStudent(m.studentId);
        const meta = STATUS_STYLE[m.status] || STATUS_STYLE.scheduled;
        return `
        <div class="card card-pad" style="margin-bottom:12px; animation:cardIn 380ms ease both; animation-delay:${i * 25}ms;">
          <div class="flex justify-between items-center wrap gap-12">
            <div class="flex items-center gap-12">
              <div class="avatar" style="width:38px;height:38px;"><i data-lucide="${meta.icon}" class="icon" style="width:17px;height:17px;"></i></div>
              <div>
                <div style="font-weight:700; font-size:13.5px;">${m.title}</div>
                <div class="small muted" style="margin-top:2px;">
                  ${student ? student.name : "Unknown student"} · with ${m.facultyName}
                </div>
                <div class="small faint" style="margin-top:2px;">
                  <i data-lucide="calendar" class="icon" style="width:11px;height:11px; vertical-align:-1px;"></i> ${fmtDate(m.date, m.time)} · ${fmtTimeRange(m.time, m.duration)} · ${m.mode}
                </div>
                ${m.notes ? `<div class="small muted" style="margin-top:6px;">${m.notes}</div>` : ""}
              </div>
            </div>
            <div style="text-align:right;">
              <span class="tag ${meta.tag}">${meta.label}</span>
              ${
                isFaculty && m.status === "scheduled"
                  ? `<div class="flex gap-8" style="margin-top:10px;">
                      <button class="btn btn-secondary btn-sm complete-btn" data-id="${m.id}">Mark completed</button>
                      <button class="btn btn-ghost btn-sm cancel-btn" data-id="${m.id}">Cancel</button>
                    </div>`
                  : ""
              }
            </div>
          </div>
        </div>`;
      })
      .join("");

    listMount.querySelectorAll(".complete-btn").forEach((btn) =>
      btn.addEventListener("click", () => {
        DB.updateMeetingStatus(btn.dataset.id, "completed");
        Nav.showToast("Meeting marked as completed.", "success");
        renderList();
      })
    );
    listMount.querySelectorAll(".cancel-btn").forEach((btn) =>
      btn.addEventListener("click", () => {
        DB.updateMeetingStatus(btn.dataset.id, "cancelled");
        Nav.showToast("Meeting cancelled.", "default");
        renderList();
      })
    );

    if (window.lucide) lucide.createIcons();
  }

  // Faculty get their own "filter by student" dropdown further down instead
  // of the generic "viewing student" switcher used on other pages.
  if (session.role === "parent") {
    Nav.mountStudentSwitcher(switcherMount, session, () => {});
  }
  renderBookingForm();
  renderFilterChips();
  renderStudentFilterOptions();
  renderList();
})();
