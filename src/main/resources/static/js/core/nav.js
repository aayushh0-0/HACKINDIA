/* ============================================================
   Shared app shell: sidebar nav, topbar, role guard, toasts.
   Every logged-in page calls Nav.initPage({...}) once the DOM
   is ready.
   ============================================================ */
(function (global) {
  "use strict";

  const ROUTES = [
    { id: "home", href: "home.html", label: "Home", icon: "layout-dashboard", roles: ["student", "parent", "faculty", "recruiter"] },
    { id: "analytics", href: "analytics.html", label: "Class Analytics", icon: "bar-chart-3", roles: ["faculty"] },
    { id: "assign", href: "assign-mentors.html", label: "Assign Mentors", icon: "user-cog", roles: ["faculty"] },
    { id: "recruiter", href: "recruiter.html", label: "Talent Search", icon: "search", roles: ["recruiter"] },
    { id: "profile", href: "profile.html", label: "Profile", icon: "user-round", roles: ["student", "parent", "faculty"] },
    { id: "roadmap", href: "roadmap.html", label: "Roadmap", icon: "route", roles: ["student", "parent", "faculty"] },
    { id: "skillgraph", href: "skill-graph.html", label: "Skill Graph & Index", icon: "radar", roles: ["student", "parent", "faculty"] },
    { id: "meetings", href: "meetings.html", label: "Meetings", icon: "calendar-check", roles: ["student", "parent", "faculty"] },
    { id: "tutor", href: "tutor.html", label: "AI Tutor", icon: "bot", roles: ["student"] },
    { id: "opportunities", href: "opportunities.html", label: "Opportunities", icon: "briefcase", roles: ["student", "parent", "faculty"] },
    { id: "resume", href: "resume.html", label: "Resume", icon: "file-text", roles: ["student", "faculty"] },
    { id: "academic", href: "academic.html", label: "Academic Records", icon: "award", roles: ["student", "parent", "faculty"] },
    { id: "cocurricular", href: "cocurricular.html", label: "Co-curricular", icon: "trophy", roles: ["student", "parent", "faculty"] },
  ];

  function showToast(message, type = "default") {
    let root = document.getElementById("toast-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "toast-root";
      document.body.appendChild(root);
    }
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    const iconName = type === "success" ? "check-circle-2" : type === "error" ? "alert-circle" : "info";
    el.innerHTML = `<i data-lucide="${iconName}" class="icon"></i><span>${message}</span>`;
    root.appendChild(el);
    if (global.lucide) global.lucide.createIcons({ nodes: [el] });
    setTimeout(() => {
      el.classList.add("hide");
      setTimeout(() => el.remove(), 250);
    }, 3200);
  }

  function consumePendingToast() {
    const raw = sessionStorage.getItem("spp_pending_toast");
    if (raw) {
      sessionStorage.removeItem("spp_pending_toast");
      try {
        const { message, type } = JSON.parse(raw);
        showToast(message, type);
      } catch (e) {}
    }
  }

  function queueToast(message, type) {
    sessionStorage.setItem("spp_pending_toast", JSON.stringify({ message, type }));
  }

  function buildSidebar(activePage, role) {
    const F = global.Features;
    const items = ROUTES.filter((r) => r.roles.includes(role) && (!F || F.on(r.id)));
    const session = global.Session.getSession();
    const linksHtml = items
      .map(
        (r) => `
        <a class="nav-link ${r.id === activePage ? "active" : ""}" href="${r.href}">
          <i data-lucide="${r.icon}" class="icon"></i>
          <span>${r.label}</span>
        </a>`
      )
      .join("");

    return `
      <div class="brand">
        <div class="brand-mark">360</div>
        <div>
          <div class="brand-name">Student360</div>
          <div class="brand-sub">AI Student Intelligence</div>
        </div>
      </div>
      <nav class="nav-list">${linksHtml}</nav>
      <div class="sidebar-footer">
        <div class="session-card">
          ${(() => {
            if (session.role === "student" && session.studentId) {
              const st = global.DB.getStudent(session.studentId);
              if (st) return global.DB.getAvatarHtml(st);
            }
            if (session.profileImage) {
              return `<div class="avatar"><img src="${session.profileImage}" alt="${session.name}" onerror="this.style.display='none'; this.parentElement.innerText='${global.DB.initials(session.name)}';" /></div>`;
            }
            return `<div class="avatar">${global.DB.initials(session.name)}</div>`;
          })()}
          <div class="session-meta">
            <div class="session-name">${session.name}</div>
            <div class="session-role">${session.role}</div>
          </div>
        </div>
        <button class="logout-btn" id="logout-btn" type="button">
          <i data-lucide="log-out" class="icon" style="width:15px;height:15px;"></i> Log out
        </button>
      </div>
    `;
  }

  function renderAccessDenied(container, homeHref) {
    container.innerHTML = `
      <div class="access-denied">
        <i data-lucide="shield-alert" class="icon"></i>
        <h3>You don't have access to this page</h3>
        <p class="small">This section isn't available for your account type.</p>
        <a href="${homeHref}" class="btn btn-primary"><i data-lucide="arrow-left" class="icon" style="width:15px;height:15px;"></i> Back to Home</a>
      </div>
    `;
    if (global.lucide) global.lucide.createIcons();
  }

  function initPage({ page, title, subtitle, allowedRoles }) {
    const session = global.Session.requireSession();
    if (!session) return null;

    if (allowedRoles && !allowedRoles.includes(session.role)) {
      queueToast("That page isn't available for your account type.", "error");
      window.location.href = "home.html";
      return null;
    }

    if (global.Features && !global.Features.on(page)) {
      queueToast("That feature isn't part of this build yet.", "default");
      window.location.href = "home.html";
      return null;
    }

    const sidebarEl = document.getElementById("sidebar");
    if (sidebarEl) sidebarEl.innerHTML = buildSidebar(page, session.role);

    const titleEl = document.getElementById("page-title");
    const subtitleEl = document.getElementById("page-subtitle");
    if (titleEl && title) titleEl.textContent = title;
    if (subtitleEl && subtitle) subtitleEl.textContent = subtitle;

    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", async () => {
        await global.Session.logout();
        window.location.href = "index.html";
      });
    }

    const menuToggle = document.getElementById("menu-toggle");
    if (menuToggle && sidebarEl) {
      let backdrop = document.querySelector(".sidebar-backdrop");
      if (!backdrop) {
        backdrop = document.createElement("div");
        backdrop.className = "sidebar-backdrop";
        document.body.appendChild(backdrop);
      }
      const closeSidebar = () => {
        sidebarEl.classList.remove("open");
        backdrop.classList.remove("show");
      };
      menuToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = sidebarEl.classList.toggle("open");
        backdrop.classList.toggle("show", open);
      });
      backdrop.addEventListener("click", closeSidebar);
      sidebarEl.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", closeSidebar));
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeSidebar();
      });
    }

    if (global.lucide) global.lucide.createIcons();
    consumePendingToast();
    return session;
  }

  function mountStudentSwitcher(container, session, onChange) {
    if (session.role === "student") {
      container.innerHTML = "";
      return;
    }
    if (session.role === "parent") {
      const child = global.DB.getStudent(session.childId);
      container.innerHTML = `
        <div class="card card-pad flex items-center gap-12">
          <i data-lucide="user-round" class="icon" style="color:var(--accent);"></i>
          <span class="small muted">Viewing —</span>
          <strong>${child ? child.name : "Unknown"}</strong>
        </div>`;
      if (global.lucide) global.lucide.createIcons();
      return;
    }
    const students = global.DB.getAllStudents();
    const currentId = global.Session.getViewingStudentId();
    container.innerHTML = `
      <div class="card card-pad flex items-center gap-12" style="flex-wrap:wrap;">
        <i data-lucide="users" class="icon" style="color:var(--accent);"></i>
        <span class="small muted">Viewing</span>
        <select class="select-inline" id="student-switcher">
          ${students
            .map(
              (s) =>
                `<option value="${s.id}" ${s.id === currentId ? "selected" : ""}>${s.name} — ${global.DB.getGoal(s.goalId).name}</option>`
            )
            .join("")}
        </select>
      </div>`;
    const select = document.getElementById("student-switcher");
    select.addEventListener("change", (e) => {
      global.Session.setViewingStudentId(e.target.value);
      onChange(e.target.value);
    });
    if (global.lucide) global.lucide.createIcons();
  }

  global.Nav = { initPage, showToast, queueToast, renderAccessDenied, mountStudentSwitcher, ROUTES };
})(window);
