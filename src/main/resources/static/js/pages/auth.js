(async function () {
  "use strict";

  // Already logged in on the server? skip straight to the dashboard.
  await Api.ensureCsrf();
  if (await Session.init()) {
    window.location.href = "home.html";
    return;
  }

  // Goals + student names for the register form come from the server.
  await DB.loadGoals();
  const directory = await DB.loadStudentsForRegister();

  /* ---------- hide features not in this round's build (js/core/features.js) ---------- */
  if (window.Features) {
    if (!Features.on("googleSignIn")) {
      const g = document.getElementById("btn-google-register");
      const div = document.querySelector("#register-form .form-divider");
      if (g) g.style.display = "none";
      if (div) div.style.display = "none";
    }
    if (!Features.on("recruiter")) {
      document.querySelectorAll('.demo-chip[data-role="recruiter"], #reg-role option[value="recruiter"]').forEach((el) => el.remove());
    }
  }

  /* ============================================================
     Google OAuth Configuration
     Set your Google Cloud OAuth 2.0 Web Client ID here.
     Example: "1234567890-abcdefg123456.apps.googleusercontent.com"
     (Client ID is a public identifier; never put client secrets in frontend code)
     ============================================================ */
  const GOOGLE_CLIENT_ID = window.STUDENT360_GOOGLE_CLIENT_ID || "479427297083-3s8hqs7pfmmoks1f0m30v38dkv6a3cqi.apps.googleusercontent.com";

  let currentGoogleProfile = null;
  let googleTokenClient = null;

  const tabLogin = document.getElementById("tab-login");
  const tabRegister = document.getElementById("tab-register");
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");

  tabLogin.addEventListener("click", () => {
    tabLogin.classList.add("active");
    tabRegister.classList.remove("active");
    loginForm.style.display = "block";
    registerForm.style.display = "none";
  });
  tabRegister.addEventListener("click", () => {
    tabRegister.classList.add("active");
    tabLogin.classList.remove("active");
    registerForm.style.display = "block";
    loginForm.style.display = "none";
  });

  /* ---------- populate role-conditional register fields ---------- */
  const goalSelect = document.getElementById("reg-goal");
  DB.GOALS.forEach((g) => {
    const opt = document.createElement("option");
    opt.value = g.id;
    opt.textContent = g.name;
    goalSelect.appendChild(opt);
  });

  const childSelect = document.getElementById("reg-child");
  directory.forEach((s) => {
    const opt = document.createElement("option");
    const goal = DB.getGoal(s.goalId);
    opt.value = s.id;
    opt.textContent = goal ? `${s.name} — ${goal.name}` : s.name;
    childSelect.appendChild(opt);
  });

  const extraBlocks = {
    student: document.getElementById("reg-extra-student"),
    parent: document.getElementById("reg-extra-parent"),
    faculty: document.getElementById("reg-extra-faculty"),
    recruiter: document.getElementById("reg-extra-recruiter"),
  };
  document.getElementById("reg-role").addEventListener("change", (e) => {
    Object.values(extraBlocks).forEach((el) => (el.style.display = "none"));
    const block = extraBlocks[e.target.value];
    if (block) block.style.display = "block";
  });

  /* ---------- Google OAuth Registration Flow ---------- */
  function handleGoogleSuccess(profile) {
    if (!profile || !profile.email) {
      Nav.showToast("Unable to verify Google email address. Please try again.", "error");
      return;
    }

    // Google fills in name + email for a NEW account. (Signing in again later
    // uses the normal login form; the server does not verify Google tokens.)
    currentGoogleProfile = profile;

    const nameField = document.getElementById("reg-name");
    const emailField = document.getElementById("reg-email");
    const passwordRow = document.getElementById("reg-password-row");
    const passwordField = document.getElementById("reg-password");
    const confirmField = document.getElementById("reg-confirm");
    const banner = document.getElementById("google-connected-banner");
    const userNameEl = document.getElementById("google-user-name");
    const userSubEl = document.getElementById("google-user-sub");
    const submitBtn = document.getElementById("reg-submit-btn");

    if (nameField) nameField.value = profile.name || "";
    if (emailField) {
      emailField.value = profile.email;
      emailField.readOnly = true;
      emailField.style.backgroundColor = "var(--surface-muted)";
    }

    // Password fields are not required when registering through Google
    if (passwordField) {
      passwordField.required = false;
      passwordField.value = "";
    }
    if (confirmField) {
      confirmField.required = false;
      confirmField.value = "";
    }
    if (passwordRow) {
      passwordRow.style.display = "none";
    }

    if (banner) {
      banner.style.display = "flex";
      if (userNameEl) userNameEl.textContent = `Connected: ${profile.name || profile.email}`;
      if (userSubEl) userSubEl.textContent = `Google Account: ${profile.email} · Choose your role below to complete setup`;
      if (window.lucide) lucide.createIcons({ nodes: [banner] });
    }

    if (submitBtn) {
      submitBtn.innerHTML = `<i data-lucide="check" class="icon" style="width:15px;height:15px;"></i> Complete Registration with Google`;
      if (window.lucide) lucide.createIcons({ nodes: [submitBtn] });
    }

    const roleSelect = document.getElementById("reg-role");
    if (roleSelect && !roleSelect.value) {
      roleSelect.focus();
    }

    Nav.showToast(`Google account verified (${profile.email}). Please select your role below.`, "success");
  }

  function handleGoogleError(err) {
    console.warn("[Student360] Google OAuth event:", err);
    const errCode = typeof err === "string" ? err : err?.type || err?.error || "";
    if (errCode === "access_denied" || errCode === "popup_closed_by_user" || errCode === "user_cancel") {
      Nav.showToast("Google sign-in was cancelled.", "default");
    } else if (errCode === "popup_blocked_by_browser") {
      Nav.showToast("Google popup was blocked. Please allow popups for this site.", "error");
    } else if (errCode === "idpiframe_initialization_failed") {
      Nav.showToast("Google OAuth origin not authorized. Check Google Cloud Console origins.", "error");
    } else {
      Nav.showToast("Google authentication failed. Please try again or register manually.", "error");
    }
  }

  function disconnectGoogle() {
    currentGoogleProfile = null;
    const emailField = document.getElementById("reg-email");
    const passwordRow = document.getElementById("reg-password-row");
    const passwordField = document.getElementById("reg-password");
    const confirmField = document.getElementById("reg-confirm");
    const banner = document.getElementById("google-connected-banner");
    const submitBtn = document.getElementById("reg-submit-btn");

    if (emailField) {
      emailField.readOnly = false;
      emailField.style.backgroundColor = "";
    }
    if (passwordRow) passwordRow.style.display = "flex";
    if (passwordField) passwordField.required = true;
    if (confirmField) confirmField.required = true;
    if (banner) banner.style.display = "none";
    if (submitBtn) {
      submitBtn.innerHTML = `<i data-lucide="user-plus" class="icon" style="width:15px;height:15px;"></i> Create account`;
      if (window.lucide) lucide.createIcons({ nodes: [submitBtn] });
    }
    Nav.showToast("Disconnected Google account. Switched to manual registration.", "default");
  }

  const cancelGoogleBtn = document.getElementById("btn-cancel-google");
  if (cancelGoogleBtn) {
    cancelGoogleBtn.addEventListener("click", disconnectGoogle);
  }

  const btnGoogleRegister = document.getElementById("btn-google-register");
  if (btnGoogleRegister) {
    btnGoogleRegister.addEventListener("click", () => {
      // Configuration check
      if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID === "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com") {
        Nav.showToast("Google OAuth Client ID not configured. Please set GOOGLE_CLIENT_ID in js/auth.js.", "error");
        console.warn("[Student360] To enable live Google authentication, configure your Google Cloud Web OAuth Client ID in js/auth.js.");
        return;
      }

      // Google Identity Services SDK availability check
      if (!window.google || !google.accounts || !google.accounts.oauth2) {
        Nav.showToast("Google authentication service is initializing. Please check your internet connection.", "error");
        return;
      }

      try {
        if (!googleTokenClient) {
          googleTokenClient = google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: "openid email profile",
            callback: async (tokenResponse) => {
              if (tokenResponse.error) {
                handleGoogleError(tokenResponse.error);
                return;
              }

              try {
                const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                  headers: {
                    Authorization: `Bearer ${tokenResponse.access_token}`,
                  },
                });

                if (!res.ok) {
                  throw new Error(`Google userinfo returned HTTP ${res.status}`);
                }

                const profile = await res.json();
                handleGoogleSuccess(profile);
              } catch (err) {
                console.error("[Student360] Google profile fetch error:", err);
                Nav.showToast("Failed to retrieve Google profile. Please try again.", "error");
              }
            },
            error_callback: (err) => {
              handleGoogleError(err);
            },
          });
        }

        // Launch official Google OAuth account selection popup
        googleTokenClient.requestAccessToken({ prompt: "select_account" });
      } catch (err) {
        console.error("[Student360] Google Auth initialization error:", err);
        Nav.showToast("Failed to launch Google Sign-In. Please check browser settings.", "error");
      }
    });
  }

  /* ---------- login ---------- */
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    try {
      await Session.login(email, password);
      window.location.href = "home.html";
    } catch (err) {
      Nav.showToast(err.message || "Login failed. Try a demo account below.", "error");
    }
  });

  /* ---------- register ---------- */
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const phone = document.getElementById("reg-phone").value.trim();
    let password = document.getElementById("reg-password").value;
    const confirm = document.getElementById("reg-confirm").value;
    const role = document.getElementById("reg-role").value;

    if (!role) {
      Nav.showToast("Please select a user type.", "error");
      return;
    }

    if (currentGoogleProfile) {
      // Google sign-up has no password; the server still needs one, so make a random one.
      password = "g-" + crypto.getRandomValues(new Uint32Array(4)).join("-");
    } else {
      if (!password) {
        Nav.showToast("Please enter a password.", "error");
        return;
      }
      if (password !== confirm) {
        Nav.showToast("Passwords do not match.", "error");
        return;
      }
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      Nav.showToast("Enter a valid 10-digit Indian mobile number.", "error");
      return;
    }

    const body = { name, email, phone, password, role };
    if (role === "student") {
      body.goalId = document.getElementById("reg-goal").value || (DB.GOALS[0] && DB.GOALS[0].id);
      body.institution = "GLBITM, Greater Noida";
    } else if (role === "parent") {
      const childId = document.getElementById("reg-child").value;
      if (childId) body.childStudentId = Number(childId);
    } else if (role === "faculty") {
      body.institution = document.getElementById("reg-institution").value.trim() || "GLBITM, Greater Noida";
    } else if (role === "recruiter") {
      body.company = document.getElementById("reg-company").value.trim() || "Your Company";
    }

    const submitBtn = document.getElementById("reg-submit-btn");
    if (submitBtn) submitBtn.disabled = true;
    try {
      await Api.json("/api/auth/register", { method: "POST", body: JSON.stringify(body), noRedirect: true });
      const session = await Session.login(email, password);
      if (currentGoogleProfile && currentGoogleProfile.picture) {
        session.profileImage = currentGoogleProfile.picture;
        Session.setSession(session);
      }
      Nav.queueToast(
        currentGoogleProfile
          ? `Welcome, ${name.split(" ")[0]}! Your account has been registered via Google.`
          : `Welcome, ${name.split(" ")[0]}! Your account has been created.`,
        "success"
      );
      window.location.href = "home.html";
    } catch (err) {
      Nav.showToast(err.message || "Registration failed. Please try again.", "error");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  /* ---------- demo logins ---------- */
  document.querySelectorAll(".demo-chip").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const role = btn.dataset.role;
      const account = DB.DEMO_ACCOUNTS[role];
      if (!account) return;
      try {
        await Session.login(account.email, account.password);
        Nav.queueToast(`Signed in as ${account.name} (demo ${role} account).`, "success");
        window.location.href = "home.html";
      } catch (err) {
        Nav.showToast("Demo login failed. Is the backend running and the database created?", "error");
      }
    });
  });

  if (window.lucide) lucide.createIcons();
})();
