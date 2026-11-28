/* ============================================================
   Small fetch wrapper for the Spring Boot API.
   Sends the session cookie + CSRF token on every write.
   ============================================================ */
(function (global) {
  "use strict";

  function getCsrfToken() {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : "";
  }

  async function ensureCsrf() {
    if (!getCsrfToken()) {
      await fetch("/api/auth/csrf", { credentials: "same-origin" }).catch(() => {});
    }
  }

  async function apiFetch(url, options = {}) {
    const headers = Object.assign({ "Content-Type": "application/json" }, options.headers || {});
    const method = (options.method || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      await ensureCsrf();
      headers["X-XSRF-TOKEN"] = getCsrfToken();
    }
    const response = await fetch(url, Object.assign({}, options, { headers, credentials: "same-origin" }));
    if (response.status === 401 && !options.noRedirect) {
      try { localStorage.removeItem("spp_session"); } catch (e) {}
      if (!/\/(index\.html)?$/.test(window.location.pathname)) window.location.href = "index.html";
      throw new Error("Unauthorized");
    }
    return response;
  }

  /** fetch + JSON, throwing a readable Error on failure */
  async function json(url, options) {
    const response = await apiFetch(url, options);
    const text = await response.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch (e) { body = null; }
    if (!response.ok) {
      const msg = (body && (body.error || body.message)) || `Request failed (${response.status})`;
      throw new Error(msg);
    }
    return body;
  }

  global.Api = { fetch: apiFetch, json, getCsrfToken, ensureCsrf };
})(window);
