/* ============================================================
   Session layer, backed by the server login (/api/auth/me).
   The logged-in user is cached in localStorage only so pages can
   render the header instantly; the server session is the truth.
   All ids are kept as strings in the browser ("1", "2", ...).
   ============================================================ */
(function (global) {
  "use strict";

  const SESSION_KEY = "spp_session";
  const VIEWING_KEY = "spp_viewing_student";
  const str = (v) => (v == null ? null : String(v));

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch (e) {
      return null;
    }
  }

  function setSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(VIEWING_KEY);
  }

  function requireSession() {
    const s = getSession();
    if (!s) {
      window.location.href = "index.html";
      return null;
    }
    return s;
  }

  function isRole(...roles) {
    const s = getSession();
    return !!s && roles.includes(s.role);
  }

  function mapSessionResponse(dto) {
    if (!dto || !dto.role) return null;
    const session = {
      id: str(dto.id),
      name: dto.name,
      email: dto.email,
      phone: dto.phone || "",
      role: dto.role,
    };
    if (dto.studentId != null) session.studentId = str(dto.studentId);
    if (dto.childIds) {
      session.childIds = dto.childIds.map(str);
      if (session.childIds.length) session.childId = session.childIds[0];
    }
    if (dto.facultyId != null) session.facultyId = str(dto.facultyId);
    if (dto.recruiterId != null) session.recruiterId = str(dto.recruiterId);
    if (dto.company) session.company = dto.company;
    if (dto.institution) session.institution = dto.institution;
    const old = getSession();
    if (old && old.email === session.email && old.profileImage) session.profileImage = old.profileImage;
    return session;
  }

  /** Ask the server who is logged in. Returns the session or null. */
  async function init() {
    try {
      const response = await Api.fetch("/api/auth/me", { noRedirect: true });
      if (!response.ok) {
        clearSession();
        return null;
      }
      const session = mapSessionResponse(await response.json());
      if (session) setSession(session);
      else clearSession();
      return session;
    } catch (e) {
      return null;
    }
  }

  /** Called at the top of every logged-in page: session + all data. */
  async function bootstrap() {
    await Api.ensureCsrf();
    const session = await init();
    if (!session) {
      window.location.href = "index.html";
      return null;
    }
    try {
      await global.DB.init();
    } catch (e) {
      console.error("[Student360] could not load data", e);
      if (global.Nav) global.Nav.queueToast("Could not load data from the server.", "error");
    }
    return session;
  }

  async function login(email, password) {
    await Api.ensureCsrf();
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error("Wrong email or password.");
    // a new session means a new CSRF token
    await fetch("/api/auth/csrf", { credentials: "same-origin" });
    const session = await init();
    if (!session) throw new Error("Login failed.");
    return session;
  }

  async function logout() {
    try {
      await Api.fetch("/api/auth/logout", { method: "POST", noRedirect: true });
    } catch (e) {
      /* already logged out is fine */
    }
    clearSession();
  }

  function getViewingStudentId() {
    const s = getSession();
    if (!s) return null;
    if (s.role === "student") return s.studentId;
    if (s.role === "parent") {
      const childIds = s.childIds || [];
      const stored = localStorage.getItem(VIEWING_KEY);
      if (stored && childIds.includes(stored)) return stored;
      return childIds.length ? childIds[0] : null;
    }
    const fromUrl = new URLSearchParams(window.location.search).get("student");
    if (fromUrl) {
      setViewingStudentId(fromUrl);
      return fromUrl;
    }
    const stored = localStorage.getItem(VIEWING_KEY);
    if (stored && global.DB && global.DB.getStudent(stored)) return stored;
    const all = global.DB ? global.DB.getAllStudents() : [];
    return all.length ? all[0].id : null;
  }

  function setViewingStudentId(id) {
    localStorage.setItem(VIEWING_KEY, String(id));
  }

  global.Session = {
    getSession,
    setSession,
    clearSession,
    requireSession,
    isRole,
    init,
    bootstrap,
    login,
    logout,
    getViewingStudentId,
    setViewingStudentId,
  };
})(window);
