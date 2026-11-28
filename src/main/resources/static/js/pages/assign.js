(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "assign",
    title: "Assign Mentors",
    allowedRoles: ["faculty"],
  });
  if (!session) return;

  const faculty = DB.getAllFaculty();
  let searchTerm = "";
  let mentorFilter = "all";

  function mentorName(student) {
    const m = student.mentorId ? DB.getFaculty(student.mentorId) : null;
    return m ? m.name : "Unassigned";
  }

  function facultyOptions(selectedId) {
    return `<option value="">Unassigned</option>` + faculty
      .map((f) => `<option value="${f.id}" ${f.id === selectedId ? "selected" : ""}>${f.name} — ${f.department}</option>`)
      .join("");
  }

  const quickFaculty = document.getElementById("quick-faculty");
  quickFaculty.innerHTML = facultyOptions(session.facultyId || faculty[0].id);

  const mentorFilterEl = document.getElementById("mentor-filter");
  mentorFilterEl.innerHTML =
    `<option value="all">All mentors</option><option value="unassigned">Unassigned</option>` +
    faculty.map((f) => `<option value="${f.id}">${f.name}</option>`).join("");

  function matchingStudents(query) {
    const q = (query || "").trim().toLowerCase();
    return DB.getAllStudents().filter((s) => !q || s.name.toLowerCase().includes(q));
  }

  function fillQuickStudentSelect() {
    const q = document.getElementById("quick-student-search").value;
    const list = matchingStudents(q);
    const select = document.getElementById("quick-student");
    select.innerHTML = list
      .slice(0, 40)
      .map((s) => `<option value="${s.id}">${s.name} — ${DB.getGoal(s.goalId).name} (${mentorName(s)})</option>`)
      .join("");
    if (!list.length) select.innerHTML = `<option value="">No matching students</option>`;
  }

  document.getElementById("quick-student-search").addEventListener("input", fillQuickStudentSelect);
  fillQuickStudentSelect();

  document.getElementById("quick-assign-btn").addEventListener("click", () => {
    const studentId = document.getElementById("quick-student").value;
    const facultyId = document.getElementById("quick-faculty").value;
    if (!studentId) {
      Nav.showToast("Select a student to assign.", "error");
      return;
    }
    DB.assignMentor(studentId, facultyId || null);
    const student = DB.getStudent(studentId);
    const mentor = facultyId ? DB.getFaculty(facultyId) : null;
    Nav.showToast(
      mentor ? `${student.name} assigned to ${mentor.name}.` : `${student.name} is now unassigned.`,
      "success"
    );
    fillQuickStudentSelect();
    renderTable();
  });

  document.getElementById("table-search").addEventListener("input", (e) => {
    searchTerm = e.target.value;
    renderTable();
  });
  mentorFilterEl.addEventListener("change", (e) => {
    mentorFilter = e.target.value;
    renderTable();
  });

  function renderTable() {
    let list = matchingStudents(searchTerm);
    if (mentorFilter === "unassigned") list = list.filter((s) => !s.mentorId);
    else if (mentorFilter !== "all") list = list.filter((s) => s.mentorId === mentorFilter);

    const tbody = document.getElementById("assign-body");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><i data-lucide="search-x" class="icon"></i><p class="small">No students match this search.</p></div></td></tr>`;
      if (window.lucide) lucide.createIcons();
      return;
    }

    tbody.innerHTML = list
      .map((s) => {
        const mentor = s.mentorId ? DB.getFaculty(s.mentorId) : null;
        return `
        <tr>
          <td><div class="flex items-center gap-8">${DB.getAvatarHtml(s, "width:28px;height:28px;font-size:10.5px;")}${s.name}</div></td>
          <td class="small muted">${s.education.year}</td>
          <td>${DB.getGoal(s.goalId).name}</td>
          <td>${mentor ? `<strong>${mentor.name}</strong><div class="small faint">${mentor.department}</div>` : `<span class="tag tag-warning">Unassigned</span>`}</td>
          <td>
            <div class="flex items-center gap-8 wrap">
              <select class="select-inline assign-select" data-id="${s.id}">${facultyOptions(s.mentorId)}</select>
              <button class="btn btn-primary btn-sm assign-row-btn" data-id="${s.id}">Assign</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    tbody.querySelectorAll(".assign-row-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const studentId = btn.dataset.id;
        const select = tbody.querySelector(`.assign-select[data-id="${studentId}"]`);
        const facultyId = select.value;
        DB.assignMentor(studentId, facultyId || null);
        const student = DB.getStudent(studentId);
        const mentor = facultyId ? DB.getFaculty(facultyId) : null;
        Nav.showToast(
          mentor ? `${student.name} assigned to ${mentor.name}.` : `${student.name} is now unassigned.`,
          "success"
        );
        fillQuickStudentSelect();
        renderTable();
      });
    });

    if (window.lucide) lucide.createIcons();
  }

  renderTable();
})();
