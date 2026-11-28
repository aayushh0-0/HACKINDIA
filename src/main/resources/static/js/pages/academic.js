/**
 * Academic Records & APAAR Verification
 * Faculty actions open a permanent DOM modal (see academic.html).
 */
(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "academic",
    title: "Academic Records & APAAR Verification",
    allowedRoles: ["student", "parent", "faculty"],
  });
  if (!session) return;

  const topbarActionMount = document.getElementById("topbar-action-mount");
  const contentEl = document.getElementById("academic-content");

  let statusFilter = "ALL";
  let searchQuery = "";
  let queueFilter = "ACTIONABLE"; // ACTIONABLE | ALL
  const FILTERS = [
    { id: "ALL", label: "All" },
    { id: "PENDING_REVIEW", label: "Pending Review" },
    { id: "UNDER_REVIEW", label: "Under Review" },
    { id: "VERIFIED", label: "Verified" },
    { id: "NEEDS_STUDENT_ACTION", label: "Needs Correction" },
    { id: "REJECTED", label: "Rejected" },
  ];

  const ACTION_META = {
    VERIFIED: {
      title: "Verify academic record",
      subtitle: "Confirm this document matches institutional records and APAAR.",
      label: "Verification remarks",
      defaultText: "Verified successfully against official institutional records and APAAR database.",
      confirmLabel: "Confirm verification",
      iconBg: "#dcfce7",
      iconColor: "#166534",
      icon: "\u2713",
      toast: "Academic record verified successfully!",
      toastType: "success",
      requireText: false,
      btnStyle: "background:#16a34a;color:#fff;border:none;",
    },
    REJECTED: {
      title: "Reject submission",
      subtitle: "Explain why this document cannot be accepted.",
      label: "Rejection remarks",
      defaultText: "Document discrepancies noted. Please re-upload authentic marksheets.",
      confirmLabel: "Reject submission",
      iconBg: "#fee2e2",
      iconColor: "#991b1b",
      icon: "\u2715",
      toast: "Submission rejected with remarks.",
      toastType: "default",
      requireText: true,
      btnStyle: "background:#dc2626;color:#fff;border:none;",
    },
    NEEDS_STUDENT_ACTION: {
      title: "Request correction",
      subtitle: "Tell the student what needs to be fixed before re-submission.",
      label: "Correction instructions",
      defaultText: "Please correct the grade / semester details and re-submit.",
      confirmLabel: "Send correction request",
      iconBg: "#ffedd5",
      iconColor: "#9a3412",
      icon: "!",
      toast: "Correction requested from student.",
      toastType: "default",
      requireText: true,
      btnStyle: "background:#ea580c;color:#fff;border:none;",
    },
    UNDER_REVIEW: {
      title: "Mark under review",
      subtitle: "Optional note while you cross-check institutional records.",
      label: "Review note (optional)",
      defaultText: "Picked up for detailed review against institutional records.",
      confirmLabel: "Mark under review",
      iconBg: "#e0f2fe",
      iconColor: "#0369a1",
      icon: "\u25ce",
      toast: "Marked as under review.",
      toastType: "default",
      requireText: false,
      btnStyle: "background:#0284c7;color:#fff;border:none;",
    },
  };

  let pendingAction = null;

  function matchesFilter(sub, filter) {
    if (!filter || filter === "ALL") return true;
    if (filter === "PENDING_REVIEW") {
      return sub.status === "PENDING_REVIEW" || sub.status === "UNDER_REVIEW";
    }
    return sub.status === filter;
  }

  function statusBadge(status) {
    const map = {
      VERIFIED: { bg: "#dcfce7", color: "#166534", border: "#86efac", label: "VERIFIED" },
      PENDING_REVIEW: { bg: "#fef3c7", color: "#92400e", border: "#fde047", label: "PENDING REVIEW" },
      REJECTED: { bg: "#fee2e2", color: "#991b1b", border: "#fca5a5", label: "REJECTED" },
      NEEDS_STUDENT_ACTION: { bg: "#ffedd5", color: "#9a3412", border: "#fdba74", label: "NEEDS CORRECTION" },
      UNDER_REVIEW: { bg: "#e0f2fe", color: "#0369a1", border: "#7dd3fc", label: "UNDER REVIEW" },
    };
    const sc = map[status] || map.PENDING_REVIEW;
    return '<span class="tag" style="background:' + sc.bg + ";color:" + sc.color + ";border:1px solid " + sc.border + ';font-weight:600;padding:4px 10px;border-radius:6px;">' + sc.label + "</span>";
  }

  function openModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    // Attach to <html> so no parent transform can break position:fixed centering
    if (el.parentNode !== document.documentElement) {
      document.documentElement.appendChild(el);
    }
    el.hidden = false;
    el.removeAttribute("hidden");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("s360-modal-open");
    // Force layout center on the viewport
    el.style.position = "fixed";
    el.style.top = "0";
    el.style.left = "0";
    el.style.right = "0";
    el.style.bottom = "0";
    el.style.display = "flex";
    el.style.alignItems = "center";
    el.style.justifyContent = "center";
    el.style.zIndex = "99999";
  }

  function closeModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    el.setAttribute("hidden", "");
    el.setAttribute("aria-hidden", "true");
    var f = document.getElementById("faculty-modal");
    var s = document.getElementById("submit-modal");
    if (f && f.hidden && s && s.hidden) {
      document.body.classList.remove("s360-modal-open");
    }
  }

  function openFacultyModal(subId, action) {
    var meta = ACTION_META[action];
    if (!meta) {
      console.error("Unknown faculty action:", action);
      return;
    }

    var subs = DB.getAcademicSubmissions() || [];
    var sub = null;
    for (var i = 0; i < subs.length; i++) {
      if (subs[i].id === subId) {
        sub = subs[i];
        break;
      }
    }
    var student = sub ? DB.getStudent(sub.studentId) : null;

    pendingAction = { subId: subId, action: action };

    document.getElementById("faculty-modal-title").textContent = meta.title;
    document.getElementById("faculty-modal-subtitle").textContent = meta.subtitle;
    document.getElementById("faculty-modal-label").textContent = meta.label;
    document.getElementById("faculty-modal-doc").textContent = sub
      ? sub.documentType + " \u00b7 " + sub.semester + " (" + sub.academicYear + ")"
      : "Selected submission";
    document.getElementById("faculty-modal-student").textContent = student ? student.name : "";

    var icon = document.getElementById("faculty-modal-icon");
    icon.textContent = meta.icon;
    icon.style.background = meta.iconBg;
    icon.style.color = meta.iconColor;

    var ta = document.getElementById("faculty-modal-remarks");
    ta.value = meta.defaultText;
    ta.style.borderColor = "";

    var err = document.getElementById("faculty-modal-error");
    err.hidden = true;
    err.setAttribute("hidden", "");

    var confirmBtn = document.getElementById("faculty-modal-confirm");
    confirmBtn.textContent = meta.confirmLabel;
    confirmBtn.setAttribute("style", meta.btnStyle + "padding:8px 14px;border-radius:8px;font-weight:600;cursor:pointer;");

    openModal("faculty-modal");
  }

  function confirmFacultyAction() {
    if (!pendingAction) return;
    var meta = ACTION_META[pendingAction.action];
    var ta = document.getElementById("faculty-modal-remarks");
    var remarks = (ta.value || "").trim();

    if (meta.requireText && !remarks) {
      var err = document.getElementById("faculty-modal-error");
      err.hidden = false;
      err.removeAttribute("hidden");
      ta.style.borderColor = "#dc2626";
      return;
    }

    DB.updateAcademicSubmission(pendingAction.subId, {
      status: pendingAction.action,
      facultyReview: {
        facultyId: session.facultyId || "fac-001",
        facultyName: session.name,
        action: pendingAction.action,
        remarks: remarks || meta.defaultText,
        reviewedAt: new Date().toISOString(),
      },
    });

    closeModal("faculty-modal");
    pendingAction = null;
    Nav.showToast(meta.toast, meta.toastType);
    render();
  }

  function openSubmitModal() {
    openModal("submit-modal");
  }


  function prettyStatus(status) {
    var map = {
      PENDING_REVIEW: { cls: "pending", label: "PENDING REVIEW", icon: "●" },
      UNDER_REVIEW: { cls: "under", label: "UNDER REVIEW", icon: "↻" },
      NEEDS_STUDENT_ACTION: { cls: "needs", label: "NEEDS CORRECTION", icon: "!" },
      VERIFIED: { cls: "verified", label: "VERIFIED", icon: "✓" },
      REJECTED: { cls: "rejected", label: "REJECTED", icon: "✕" },
    };
    var m = map[status] || map.PENDING_REVIEW;
    return '<span class="ar-status ' + m.cls + '"><span>' + m.icon + "</span> " + m.label + "</span>";
  }

  function studentSearchBlob(s) {
    return [
      s.name,
      s.id,
      s.apaarId,
      s.univRoll,
      s.phone,
      s.education && s.education.course,
      s.education && s.education.institution,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
  }

  function matchesStudentSearch(s, q) {
    if (!q) return true;
    return studentSearchBlob(s).indexOf(q.toLowerCase().trim()) !== -1;
  }

  function getFacultyQueue(facultyId) {
    var list = facultyId
      ? DB.getAcademicSubmissionsForFaculty(facultyId)
      : DB.getAcademicSubmissions();
    return list.slice().sort(function (a, b) {
      return new Date(b.submissionDate) - new Date(a.submissionDate);
    });
  }

  function isActionableStatus(st) {
    return st === "PENDING_REVIEW" || st === "UNDER_REVIEW" || st === "NEEDS_STUDENT_ACTION";
  }


  var activeObjectUrl = null;
  function revokePreviewUrl() {
    if (activeObjectUrl) {
      try { URL.revokeObjectURL(activeObjectUrl); } catch (e) {}
      activeObjectUrl = null;
    }
  }
  function closeDocPreview() {
    var modal = document.getElementById("doc-preview-modal");
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("hidden", "");
    modal.setAttribute("aria-hidden", "true");
    modal.style.display = "none";
    var body = document.getElementById("doc-preview-body");
    if (body) body.innerHTML = "";
    revokePreviewUrl();
    var newtab = document.getElementById("doc-preview-newtab");
    if (newtab) { newtab.hidden = true; newtab.onclick = null; }
  }
  function openDocPreview(sub) {
    var modal = document.getElementById("doc-preview-modal");
    var body = document.getElementById("doc-preview-body");
    var titleEl = document.getElementById("doc-preview-title");
    var meta = document.getElementById("doc-preview-meta");
    var newtab = document.getElementById("doc-preview-newtab");
    if (!modal || !body) return;

    revokePreviewUrl();
    body.innerHTML = '<div class="doc-preview-empty">Loading preview…</div>';
    var fileName = (sub && sub.fileName) || "document";
    titleEl.textContent = fileName;
    meta.textContent = "Loading…";

    if (modal.parentNode !== document.documentElement) document.documentElement.appendChild(modal);
    modal.hidden = false;
    modal.removeAttribute("hidden");
    modal.setAttribute("aria-hidden", "false");
    modal.style.display = "flex";

    function showError(msg) {
      body.innerHTML = '<div class="doc-preview-empty"><strong>Preview unavailable</strong><br/>' + msg + "</div>";
      if (newtab) newtab.hidden = true;
      meta.textContent = (sub && sub.fileMime) || "Attached document";
    }

    function renderFromUrl(url, mime, size) {
      body.innerHTML = "";
      meta.textContent =
        (mime || "file") + (size ? " · " + (size / 1024).toFixed(1) + " KB" : "");
      if (mime && mime.indexOf("image/") === 0) {
        var img = document.createElement("img");
        img.src = url;
        img.alt = fileName;
        body.appendChild(img);
      } else if (mime && mime.indexOf("pdf") >= 0) {
        var iframe = document.createElement("iframe");
        iframe.title = fileName;
        iframe.src = url;
        body.appendChild(iframe);
      } else if ((fileName || "").toLowerCase().indexOf(".pdf") >= 0) {
        var iframe2 = document.createElement("iframe");
        iframe2.title = fileName;
        iframe2.src = url;
        body.appendChild(iframe2);
      } else {
        showError("Supported previews: PDF, PNG, JPG, JPEG, GIF, WEBP.");
        return;
      }
      if (newtab) {
        newtab.hidden = false;
        newtab.onclick = function () {
          window.open(url, "_blank", "noopener");
        };
      }
    }

    // Prefer IndexedDB blob by submission id
    var tryId = sub && sub.id;
    var dataUrl = sub && (sub.fileDataUrl || sub.fileData);

    function fromDataUrl() {
      if (!dataUrl) {
        showError(
          "No file bytes are stored for this submission. Ask the student to re-upload the document (new uploads are stored for in-app preview)."
        );
        return;
      }
      var mime = (sub && sub.fileMime) || "";
      if (!mime && dataUrl.indexOf("data:") === 0) mime = dataUrl.split(";")[0].replace("data:", "");
      renderFromUrl(dataUrl, mime, sub && sub.fileSize);
    }

    if (tryId && window.FileStore) {
      FileStore.getFile(tryId)
        .then(function (rec) {
          if (rec && rec.blob) {
            activeObjectUrl = URL.createObjectURL(rec.blob);
            renderFromUrl(activeObjectUrl, rec.type || sub.fileMime, rec.size || sub.fileSize);
          } else {
            fromDataUrl();
          }
        })
        .catch(function () {
          fromDataUrl();
        });
    } else {
      fromDataUrl();
    }
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return resolve(null);
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error("read failed")); };
      reader.readAsDataURL(file);
    });
  }

  function render() {
    var role = session.role;
    var studentId = Session.getViewingStudentId();
    var student = DB.getStudent(studentId);

    if (!student) {
      contentEl.innerHTML = '<div class="card card-pad text-center"><p class="muted">No student profile selected.</p></div>';
      if (window.lucide) lucide.createIcons();
      return;
    }

    if (role === "student") {
      topbarActionMount.innerHTML =
        '<button class="btn btn-primary" type="button" id="open-submit-modal-btn">' +
        '<i data-lucide="upload-cloud" class="icon" style="width:15px;height:15px;"></i> Submit Academic Record</button>';
    } else {
      topbarActionMount.innerHTML = "";
    }

    var facultyId = session.facultyId || "fac-001";
    var facultyQueue = role === "faculty" ? getFacultyQueue(facultyId) : [];
    if (role === "faculty" && searchQuery) {
      facultyQueue = facultyQueue.filter(function (sub) {
        var st = DB.getStudent(sub.studentId);
        return st && matchesStudentSearch(st, searchQuery);
      });
    }
    var queueVisible =
      role === "faculty"
        ? facultyQueue.filter(function (sub) {
            if (queueFilter === "ACTIONABLE") return isActionableStatus(sub.status);
            return true;
          })
        : [];

    var allSubmissions = DB.getAcademicSubmissionsForStudent(student.id).slice();
    allSubmissions.sort(function (a, b) {
      return new Date(b.submissionDate) - new Date(a.submissionDate);
    });
    var submissions = allSubmissions.filter(function (s) {
      return matchesFilter(s, statusFilter);
    });

    function countFor(id) {
      if (id === "ALL") return allSubmissions.length;
      return allSubmissions.filter(function (s) {
        return matchesFilter(s, id);
      }).length;
    }

    var mentorName = "Dr. Meenakshi Rao";
    if (student.mentorId) {
      var fac = DB.getFaculty(student.mentorId);
      if (fac) mentorName = fac.name;
    }

    var verifiedCount = allSubmissions.filter(function (s) {
      return s.status === "VERIFIED";
    }).length;
    var pendingCount = allSubmissions.filter(function (s) {
      return s.status === "PENDING_REVIEW" || s.status === "UNDER_REVIEW";
    }).length;

    var filterHtml = "";
    if (role === "faculty" || role === "student" || role === "parent") {
      filterHtml =
        '<div style="padding:12px 20px;border-bottom:1px solid var(--border,#e2e8f0);display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--bg-subtle,#f8fafc);">' +
        '<span class="small muted" style="font-weight:600;margin-right:4px;">Filter:</span>';
      for (var fi = 0; fi < FILTERS.length; fi++) {
        var f = FILTERS[fi];
        var active = statusFilter === f.id;
        filterHtml +=
          '<button type="button" class="btn btn-sm filter-status-chip" data-filter="' +
          f.id +
          '" style="border-radius:999px;padding:5px 12px;font-size:12px;font-weight:600;cursor:pointer;border:1px solid ' +
          (active ? "var(--accent,#4f46e5)" : "var(--border,#e2e8f0)") +
          ";background:" +
          (active ? "var(--accent-soft,#eef2ff)" : "#fff") +
          ";color:" +
          (active ? "var(--accent,#4f46e5)" : "var(--text,#0f172a)") +
          ';">' +
          f.label +
          " (" +
          countFor(f.id) +
          ")</button>";
      }
      filterHtml += "</div>";
    }

    var listHtml = "";
    if (allSubmissions.length === 0) {
      listHtml =
        '<div class="text-center" style="padding:40px 0;"><p class="muted">No academic records submitted yet.</p>' +
        (role === "student"
          ? '<button class="btn btn-primary btn-sm" type="button" id="empty-submit-btn" style="margin-top:10px;">Submit Your First Marksheet</button>'
          : "") +
        "</div>";
    } else if (submissions.length === 0) {
      listHtml =
        '<div class="text-center" style="padding:32px 0;"><p class="muted">No submissions match this filter.</p>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="clear-filter-btn" style="margin-top:8px;">Show all</button></div>';
    } else {
      listHtml = '<div style="display:flex;flex-direction:column;gap:16px;">';
      for (var si = 0; si < submissions.length; si++) {
        var sub = submissions[si];
        var actionable =
          role === "faculty" &&
          (sub.status === "PENDING_REVIEW" ||
            sub.status === "UNDER_REVIEW" ||
            sub.status === "NEEDS_STUDENT_ACTION");
        var dateStr = new Date(sub.submissionDate).toLocaleDateString("en-IN", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });

        listHtml +=
          '<div style="border:1px solid var(--border,#e2e8f0);border-radius:10px;padding:16px;background:#fff;">' +
          '<div class="flex items-center justify-between" style="margin-bottom:10px;flex-wrap:wrap;gap:10px;">' +
          '<div class="flex items-center gap-12">' +
          '<div style="background:var(--bg-subtle,#f8fafc);padding:8px;border-radius:8px;"><i data-lucide="file-text" class="icon" style="width:20px;height:20px;color:var(--accent);"></i></div>' +
          "<div><h4 style=\"margin:0;font-size:15px;font-weight:600;\">" +
          sub.documentType +
          " — " +
          sub.semester +
          " (" +
          sub.academicYear +
          ')</h4><div class="small muted">' +
          sub.course +
          " · Submitted on " +
          dateStr +
          "</div></div></div>" +
          statusBadge(sub.status) +
          "</div>" +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;background:var(--bg-subtle,#f8fafc);padding:12px;border-radius:8px;margin-bottom:12px;font-size:13px;">' +
          '<div><span class="muted">Declared Grade / CGPA:</span> <strong>' +
          sub.grade +
          "</strong></div>" +
          '<div><span class="muted">Attached Document:</span> <button type="button" class="doc-preview-link" data-sub-id="' +
          sub.id +
          '" data-file="' +
          (sub.fileName || "") +
          '">' +
          (sub.fileName || "document") +
          "</button></div>" +
          '<div style="grid-column:1/-1;"><span class="muted">Student Remarks:</span> ' +
          (sub.remarks || "None provided.") +
          "</div></div>";

        if (sub.facultyReview) {
          var rDate = sub.facultyReview.reviewedAt
            ? new Date(sub.facultyReview.reviewedAt).toLocaleDateString("en-IN", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })
            : "";
          var rColor = sub.status === "VERIFIED" ? "#166534" : sub.status === "REJECTED" ? "#991b1b" : "#9a3412";
          var rBg = sub.status === "VERIFIED" ? "#f0fdf4" : sub.status === "REJECTED" ? "#fef2f2" : "#fff7ed";
          listHtml +=
            '<div style="border-top:1px dashed var(--border,#e2e8f0);padding-top:10px;margin-top:10px;font-size:13px;">' +
            '<div class="flex items-center justify-between" style="margin-bottom:4px;">' +
            '<span style="font-weight:600;">Faculty Review (' +
            sub.facultyReview.facultyName +
            '):</span><span class="small muted">' +
            rDate +
            "</span></div>" +
            '<p style="margin:0;color:' +
            rColor +
            ";background:" +
            rBg +
            ';padding:8px 12px;border-radius:6px;">' +
            sub.facultyReview.remarks +
            "</p></div>";
        }

        if (actionable) {
          listHtml +=
            '<div class="fac-actions">' +
            '<span class="fac-actions-label">Faculty Action:</span>' +
            '<button type="button" class="fac-act-btn verify faculty-action-btn" data-sub-id="' +
            sub.id +
            '" data-action="VERIFIED">Verify</button>' +
            '<button type="button" class="fac-act-btn review faculty-action-btn" data-sub-id="' +
            sub.id +
            '" data-action="UNDER_REVIEW">Mark Under Review</button>' +
            '<button type="button" class="fac-act-btn reject faculty-action-btn" data-sub-id="' +
            sub.id +
            '" data-action="REJECTED">Reject with Remarks</button>' +
            '<button type="button" class="fac-act-btn correct faculty-action-btn" data-sub-id="' +
            sub.id +
            '" data-action="NEEDS_STUDENT_ACTION">Request Correction</button>' +
            "</div>";
        } else if (role === "faculty" && (sub.status === "VERIFIED" || sub.status === "REJECTED")) {
          listHtml +=
            '<div style="border-top:1px solid var(--border,#e2e8f0);padding-top:10px;margin-top:10px;">' +
            '<span class="small muted">Decision closed — switch filter to Pending / Needs Correction to work the queue.</span></div>';
        }

        listHtml += "</div>";
      }
      listHtml += "</div>";
    }

    var searchAndQueueHtml = "";
    if (role === "faculty") {
      var actionableN = facultyQueue.filter(function (s) {
        return isActionableStatus(s.status);
      }).length;
      var qCount = queueVisible.length;

      searchAndQueueHtml =
        '<div class="ar-page">' +
        '<div class="ar-search-card">' +
        '<div class="ar-search-label">Find student</div>' +
        '<div class="ar-search-row">' +
        '<div class="ar-search-field">' +
        '<svg class="ar-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
        '<input type="search" id="student-search-input" placeholder="Search by name, APAAR ID, university roll no., or student ID" value="' +
        (searchQuery || "").replace(/"/g, "&quot;") +
        '" />' +
        "</div>" +
        '<span class="ar-search-hint">e.g. Aarav, APAAR-2026-…, GLB/CSE/2023/001</span>' +
        "</div></div>" +
        '<div class="ar-queue">' +
        '<div class="ar-queue-head">' +
        '<div class="ar-queue-title-row">' +
        '<div class="ar-queue-icon"><i data-lucide="clipboard-list" class="icon" style="width:18px;height:18px;"></i></div>' +
        "<div><h3>Verification request queue</h3>" +
        "<p>All mentee submissions — click a row to open that student\\'s profile &amp; records</p></div></div>" +
        '<div class="ar-queue-controls">' +
        '<button type="button" class="ar-chip queue-scope-btn ' +
        (queueFilter === "ACTIONABLE" ? "active" : "") +
        '" data-scope="ACTIONABLE"><span class="ar-chip-dot"></span> Needs action (' +
        actionableN +
        ")</button>" +
        '<button type="button" class="ar-chip queue-scope-btn ' +
        (queueFilter === "ALL" ? "active" : "") +
        '" data-scope="ALL">All (' +
        facultyQueue.length +
        ")</button>" +
        '<select class="ar-sort" id="queue-sort" aria-label="Sort">' +
        '<option value="newest">↑ Newest first</option>' +
        '<option value="oldest">↓ Oldest first</option>' +
        "</select></div></div>";

      if (qCount === 0) {
        searchAndQueueHtml += '<div class="ar-empty">No verification requests match this view.</div>';
      } else {
        searchAndQueueHtml +=
          '<div style="overflow-x:auto;"><table class="ar-table"><thead><tr>' +
          "<th>Student</th><th>Document</th><th>IDs</th><th>Submitted</th><th>Status</th><th>Actions</th>" +
          "</tr></thead><tbody>";
        for (var qi = 0; qi < queueVisible.length; qi++) {
          var qsub = queueVisible[qi];
          var qst = DB.getStudent(qsub.studentId);
          if (!qst) continue;
          var selected = qst.id === student.id;
          var qDate = new Date(qsub.submissionDate).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          });
          searchAndQueueHtml +=
            '<tr class="queue-row' +
            (selected ? " is-selected" : "") +
            '" data-student-id="' +
            qst.id +
            '">' +
            '<td><div class="ar-stu">' +
            DB.getAvatarHtml(qst, "width:36px;height:36px;font-size:12px;") +
            '<div><div class="ar-stu-name">' +
            qst.name +
            '</div><div class="ar-stu-course">' +
            (qst.education ? qst.education.course : "") +
            "</div></div></div></td>" +
            '<td><div class="ar-doc-title">' +
            qsub.documentType +
            '</div><div class="ar-doc-sub">' +
            qsub.semester +
            " · " +
            qsub.grade +
            "</div></td>" +
            '<td><div class="ar-ids">' +
            (qst.univRoll || qst.id) +
            '<div class="muted">' +
            (qst.apaarId || "") +
            "</div></div></td>" +
            '<td><span class="ar-date">' +
            qDate +
            "</span></td>" +
            "<td>" +
            prettyStatus(qsub.status) +
            "</td>" +
            '<td><div class="ar-actions">' +
            '<button type="button" class="ar-view-btn queue-view-btn" data-student-id="' +
            qst.id +
            '">View</button>' +
            '<button type="button" class="ar-more-btn" aria-label="More">⋮</button>' +
            "</div></td></tr>";
        }
        searchAndQueueHtml += "</tbody></table></div>";
      }
      searchAndQueueHtml += "</div>";

      var underCount = allSubmissions.filter(function (s) {
        return s.status === "UNDER_REVIEW";
      }).length;
      var needsCount = allSubmissions.filter(function (s) {
        return s.status === "NEEDS_STUDENT_ACTION";
      }).length;

      searchAndQueueHtml +=
        '<div class="ar-open-strip">' +
        '<span class="label">Open profile:</span>' +
        '<span class="name">' +
        student.name +
        "</span>" +
        '<span class="ar-tag roll">' +
        (student.univRoll || student.id) +
        "</span>" +
        (student.apaarId ? '<span class="ar-tag apaar">' + student.apaarId + "</span>" : "") +
        "</div>" +
        '<div class="ar-profile-grid">' +
        '<div class="ar-apaar-card">' +
        '<div class="ar-apaar-top">' +
        '<div class="ar-apaar-brand">' +
        '<div class="ar-apaar-icon"><i data-lucide="shield-check" class="icon" style="width:20px;height:20px;"></i></div>' +
        "<div><h3>AICTE APAAR Digital ID</h3>" +
        "<p>Automated Permanent Academic Account Registry (APAAR)</p></div></div>" +
        '<span class="ar-pill-ok">ACTIVE / VERIFIED</span></div>' +
        '<div class="ar-apaar-id-box"><div class="lbl">APAAR ID Number</div>' +
        '<div class="val">' +
        (student.apaarId || "—") +
        ' <button type="button" class="ar-copy-btn" data-copy="' +
        (student.apaarId || "") +
        '" title="Copy">⧉</button></div></div>' +
        '<p class="ar-apaar-foot">Linked with Academic Bank of Credits (ABC) for seamless verification of academic credentials across institutions.</p>' +
        '<a class="ar-link" href="profile.html?student=' +
        student.id +
        '">View APAAR Profile →</a></div>' +
        '<div class="ar-id-card">' +
        '<div class="ar-id-top">' +
        '<div class="ar-id-person">' +
        DB.getAvatarHtml(student, "width:48px;height:48px;font-size:16px;") +
        "<div><h3>" +
        student.name +
        "</h3><p>" +
        student.education.course +
        " · " +
        student.education.year +
        "</p></div></div>" +
        '<a class="ar-link" href="profile.html?student=' +
        student.id +
        '">View Full Profile ↗</a></div>' +
        '<div class="ar-meta-grid">' +
        '<div class="ar-meta-cell"><div class="lbl">University Roll No.</div><div class="val">' +
        (student.univRoll || student.id) +
        "</div></div>" +
        '<div class="ar-meta-cell"><div class="lbl">APAAR ID</div><div class="val" style="font-size:11px;">' +
        (student.apaarId || "—") +
        "</div></div>" +
        '<div class="ar-meta-cell"><div class="lbl">Assigned Mentor</div><div class="val">' +
        mentorName +
        "</div></div></div>" +
        '<div class="ar-stats">' +
        '<div class="ar-stat total"><div class="n">' +
        allSubmissions.length +
        '</div><div class="l">Total Submissions</div></div>' +
        '<div class="ar-stat ok"><div class="n">' +
        verifiedCount +
        '</div><div class="l">Verified</div></div>' +
        '<div class="ar-stat warn"><div class="n">' +
        underCount +
        '</div><div class="l">Under Review</div></div>' +
        '<div class="ar-stat danger"><div class="n">' +
        needsCount +
        '</div><div class="l">Needs Action</div></div>' +
        "</div></div></div></div>";
    }

    contentEl.innerHTML =
      searchAndQueueHtml +
      '<div class="card" style="padding:0;overflow:hidden;">' +
      '<div style="padding:16px 20px;border-bottom:1px solid var(--border,#e2e8f0);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">' +
      "<div><h3 style=\"margin:0;font-size:16px;\">Academic Credentials &amp; Marksheet Submissions</h3>" +
      '<p class="small muted" style="margin:2px 0 0;">Review status and faculty verification history for ' +
      student.name +
      "</p></div>" +
      (role === "student"
        ? '<button class="btn btn-sm btn-primary" type="button" id="inline-submit-btn">+ New Submission</button>'
        : "") +
      "</div>" +
      filterHtml +
      '<div style="padding:20px;">' +
      listHtml +
      "</div></div>";

    var openBtn = document.getElementById("open-submit-modal-btn");
    if (openBtn) openBtn.onclick = openSubmitModal;
    var inlineBtn = document.getElementById("inline-submit-btn");
    if (inlineBtn) inlineBtn.onclick = openSubmitModal;
    var emptyBtn = document.getElementById("empty-submit-btn");
    if (emptyBtn) emptyBtn.onclick = openSubmitModal;

    var chips = document.querySelectorAll(".filter-status-chip");
    for (var ci = 0; ci < chips.length; ci++) {
      chips[ci].addEventListener("click", function (ev) {
        statusFilter = ev.currentTarget.getAttribute("data-filter") || "ALL";
        render();
      });
    }
    var clearBtn = document.getElementById("clear-filter-btn");
    if (clearBtn) {
      clearBtn.onclick = function () {
        statusFilter = "ALL";
        render();
      };
    }

    var links = document.querySelectorAll(".doc-preview-link");
    for (var li = 0; li < links.length; li++) {
      links[li].addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var sid = ev.currentTarget.getAttribute("data-sub-id");
        var subs = DB.getAcademicSubmissions() || [];
        var found = null;
        for (var j = 0; j < subs.length; j++) {
          if (String(subs[j].id) === String(sid)) { found = subs[j]; break; }
        }
        openDocPreview(found || { fileName: ev.currentTarget.getAttribute("data-file") });
      });
    }

    var actionBtns = document.querySelectorAll(".faculty-action-btn");
    for (var ai = 0; ai < actionBtns.length; ai++) {
      actionBtns[ai].addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var btn = ev.currentTarget;
        openFacultyModal(btn.getAttribute("data-sub-id"), btn.getAttribute("data-action"));
      });
    }

    var searchInput = document.getElementById("student-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function (ev) {
        searchQuery = ev.target.value || "";
        clearTimeout(window.__s360SearchT);
        window.__s360SearchT = setTimeout(function () {
          render();
        }, 220);
      });
      if (window.__s360KeepSearchFocus) {
        var v = searchInput.value;
        searchInput.focus();
        try {
          searchInput.setSelectionRange(v.length, v.length);
        } catch (e) {}
        window.__s360KeepSearchFocus = false;
      }
      searchInput.addEventListener("keydown", function () {
        window.__s360KeepSearchFocus = true;
      });
    }

    var scopeBtns = document.querySelectorAll(".queue-scope-btn");
    for (var si = 0; si < scopeBtns.length; si++) {
      scopeBtns[si].addEventListener("click", function (ev) {
        queueFilter = ev.currentTarget.getAttribute("data-scope") || "ACTIONABLE";
        render();
      });
    }

    var rows = document.querySelectorAll(".queue-row");
    for (var ri = 0; ri < rows.length; ri++) {
      rows[ri].addEventListener("click", function (ev) {
        var sid = ev.currentTarget.getAttribute("data-student-id");
        if (!sid) return;
        Session.setViewingStudentId(sid);
        window.__s360ScrollProfile = true;
        render();
        // scroll to profile cards
        var cards = contentEl.querySelector(".grid.grid-2");
        if (cards) cards.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    var viewBtns = document.querySelectorAll(".queue-view-btn");
    for (var vi = 0; vi < viewBtns.length; vi++) {
      viewBtns[vi].addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var sid = ev.currentTarget.getAttribute("data-student-id");
        if (!sid) return;
        Session.setViewingStudentId(sid);
        render();
      });
    }

    var copyBtns = document.querySelectorAll("[data-copy]");
    for (var ci = 0; ci < copyBtns.length; ci++) {
      copyBtns[ci].addEventListener("click", function (ev) {
        ev.preventDefault();
        var val = ev.currentTarget.getAttribute("data-copy") || "";
        if (!val) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).then(function () {
            Nav.showToast("APAAR ID copied", "success");
          });
        } else {
          Nav.showToast(val, "default");
        }
      });
    }

    var profileCards = contentEl.querySelector(".ar-profile-grid");
    if (profileCards && window.__s360ScrollProfile) {
      profileCards.scrollIntoView({ behavior: "smooth", block: "start" });
      window.__s360ScrollProfile = false;
    }

    if (window.lucide) lucide.createIcons();
  }

  /* Wire permanent modals once */
  var closeFaculty = document.querySelectorAll("[data-close='faculty']");
  for (var cfi = 0; cfi < closeFaculty.length; cfi++) {
    closeFaculty[cfi].addEventListener("click", function () {
      closeModal("faculty-modal");
      pendingAction = null;
    });
  }
  var closeSubmit = document.querySelectorAll("[data-close='submit']");
  for (var csi = 0; csi < closeSubmit.length; csi++) {
    closeSubmit[csi].addEventListener("click", function () {
      closeModal("submit-modal");
    });
  }

  document.getElementById("faculty-modal-confirm").addEventListener("click", confirmFacultyAction);

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var fm = document.getElementById("faculty-modal");
    var sm = document.getElementById("submit-modal");
    if (fm && !fm.hidden) {
      closeModal("faculty-modal");
      pendingAction = null;
    }
    if (sm && !sm.hidden) closeModal("submit-modal");
  });

  // File dropzone label + drag state
  (function wireDropzone() {
    var zone = document.getElementById("sub-dropzone");
    var input = document.getElementById("sub-file");
    var label = document.getElementById("sub-file-label");
    if (!zone || !input) return;
    function setName() {
      if (!label) return;
      var zone = document.getElementById("sub-dropzone");
      if (input.files && input.files[0]) {
        var f = input.files[0];
        var mb = (f.size / (1024 * 1024)).toFixed(2);
        label.textContent = f.name + " (" + mb + " MB)";
        if (zone) zone.classList.add("has-file");
      } else {
        label.textContent = "Drag & drop your file here";
        if (zone) zone.classList.remove("has-file");
      }
    }
    input.addEventListener("change", setName);
    zone.addEventListener("dragover", function (e) {
      e.preventDefault();
      zone.classList.add("is-drag");
    });
    zone.addEventListener("dragleave", function () {
      zone.classList.remove("is-drag");
    });
    zone.addEventListener("drop", function (e) {
      e.preventDefault();
      zone.classList.remove("is-drag");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        try {
          input.files = e.dataTransfer.files;
        } catch (err) {}
        setName();
      }
    });
  })();

  document.getElementById("academic-submit-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var studentId = Session.getViewingStudentId();
    var fileInput = document.getElementById("sub-file");
    var file = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
    if (file && file.size > 10 * 1024 * 1024) {
      Nav.showToast("File must be 10 MB or smaller.", "error");
      return;
    }
    var fileName = file ? file.name : "marksheet_official.pdf";
    var fileMime = file ? file.type || "application/pdf" : "application/pdf";
    var fileSize = file ? file.size : 0;
    var subId = "acad-" + Date.now();
    var fileDataUrl = null;

    // The file is saved with the record in MySQL, so faculty can open it from any device.
    var MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
    if (file) {
      if (file.size > MAX_UPLOAD_BYTES) {
        Nav.showToast("Please upload a file under 8 MB.", "error");
        return;
      }
      try {
        fileDataUrl = await readFileAsDataUrl(file);
      } catch (err) {
        Nav.showToast("Could not read the selected file.", "error");
        return;
      }
      // Also keep a local copy for fast preview in this browser.
      if (window.FileStore) FileStore.putFile(subId, file).catch(function () {});
    }

    DB.addAcademicSubmission({
      id: subId,
      studentId: studentId,
      documentType: document.getElementById("sub-doc-type").value,
      academicYear: document.getElementById("sub-year").value,
      semester: document.getElementById("sub-semester").value,
      course: document.getElementById("sub-course").value,
      grade: document.getElementById("sub-grade").value,
      remarks: "",
      fileName: fileName,
      fileDataUrl: fileDataUrl,
      fileMime: fileMime,
      fileSize: fileSize,
      hasStoredFile: !!(file && window.FileStore),
      status: "PENDING_REVIEW",
      submissionDate: new Date().toISOString(),
      facultyReview: null,
      reviewHistory: [],
    });
    Nav.showToast("Academic record submitted successfully for mentor verification!", "success");
    closeModal("submit-modal");
    render();
  });

  window.openFacultyModal = openFacultyModal;
  window.openSubmitModal = openSubmitModal;

  document.querySelectorAll("[data-close-preview]").forEach(function (el) {
    el.addEventListener("click", closeDocPreview);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var pm = document.getElementById("doc-preview-modal");
    if (pm && !pm.hidden) closeDocPreview();
  });

  render();
})();
