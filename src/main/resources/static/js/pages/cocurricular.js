/**
 * Co-curricular Activities — same verification workflow as Academic Records.
 */
(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  var session = Nav.initPage({
    page: "cocurricular",
    title: "Co-curricular Activities",
    allowedRoles: ["student", "parent", "faculty"],
  });
  if (!session) return;

  var contentEl = document.getElementById("co-content");
  var topbarActionMount = document.getElementById("topbar-action-mount");
  var statusFilter = "ALL";
  var searchQuery = "";
  var queueFilter = "ACTIONABLE";
  var pendingAction = null;
  var activeProofPreviewUrl = null;
  var proofPreviewRequest = 0;
  var proofPreviewTrigger = null;

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function studentActivitiesUrl(studentId) {
    var url = new URL(window.location.href);
    url.searchParams.set("student", studentId);
    url.hash = "co-activity-submissions";
    return url.href;
  }

  function closeProofPreview() {
    proofPreviewRequest += 1;
    var modal = document.getElementById("co-proof-preview-modal");
    var body = document.getElementById("co-proof-preview-body");
    if (body) body.replaceChildren();
    if (activeProofPreviewUrl) {
      URL.revokeObjectURL(activeProofPreviewUrl);
      activeProofPreviewUrl = null;
    }
    if (modal) {
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
    }
    if (proofPreviewTrigger && document.contains(proofPreviewTrigger)) proofPreviewTrigger.focus();
    proofPreviewTrigger = null;
  }

  async function openProofPreview(submissionId, fileName, trigger) {
    var modal = document.getElementById("co-proof-preview-modal");
    var title = document.getElementById("co-proof-preview-title");
    var meta = document.getElementById("co-proof-preview-meta");
    var body = document.getElementById("co-proof-preview-body");
    var newTabButton = document.getElementById("co-proof-preview-newtab");
    closeProofPreview();
    var requestId = proofPreviewRequest;
    proofPreviewTrigger = trigger;
    title.textContent = fileName || "Proof document";
    meta.textContent = "Co-curricular activity proof";
    body.innerHTML = '<div class="doc-preview-empty">Loading proof document…</div>';
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    newTabButton.hidden = true;
    document.getElementById("co-proof-preview-close").focus();

    try {
      var response = await Api.fetch(DB.cocurricularProofUrl(submissionId));
      if (requestId !== proofPreviewRequest) return;
      if (!response.ok) {
        var errorBody = null;
        try {
          errorBody = await response.json();
        } catch (error) {
          errorBody = null;
        }
        throw new Error((errorBody && (errorBody.message || errorBody.error)) || "Could not load this proof document.");
      }

      var blob = await response.blob();
      if (requestId !== proofPreviewRequest) return;
      var contentType = (response.headers.get("Content-Type") || blob.type).split(";")[0].toLowerCase();
      if (contentType !== "application/pdf" && !["image/png", "image/jpeg", "image/webp"].includes(contentType)) {
        throw new Error("This proof file type cannot be previewed.");
      }

      activeProofPreviewUrl = URL.createObjectURL(blob);
      body.replaceChildren();
      var preview;
      if (contentType === "application/pdf") {
        preview = document.createElement("iframe");
        preview.title = fileName || "PDF proof preview";
      } else {
        preview = document.createElement("img");
        preview.alt = fileName || "Proof image preview";
      }
      preview.src = activeProofPreviewUrl;
      body.appendChild(preview);
      newTabButton.hidden = false;
      newTabButton.onclick = function () {
        if (activeProofPreviewUrl) window.open(activeProofPreviewUrl, "_blank", "noopener,noreferrer");
      };
    } catch (error) {
      if (requestId !== proofPreviewRequest) return;
      body.replaceChildren();
      var message = document.createElement("div");
      message.className = "doc-preview-empty";
      var heading = document.createElement("strong");
      heading.textContent = "Preview unavailable";
      message.append(heading, document.createElement("br"), document.createTextNode(error.message));
      body.appendChild(message);
    }
  }

  var FILTERS = [
    { id: "ALL", label: "All" },
    { id: "PENDING_REVIEW", label: "Pending Review" },
    { id: "UNDER_REVIEW", label: "Under Review" },
    { id: "VERIFIED", label: "Verified" },
    { id: "NEEDS_STUDENT_ACTION", label: "Needs Correction" },
    { id: "REJECTED", label: "Rejected" },
  ];

  var ACTION_META = {
    VERIFIED: {
      title: "Verify activity",
      subtitle: "Confirm this co-curricular activity against institutional records.",
      label: "Verification remarks",
      defaultText: "Activity verified successfully against supporting evidence.",
      confirmLabel: "Confirm verification",
      iconBg: "#dcfce7",
      iconColor: "#166534",
      icon: "\u2713",
      toast: "Co-curricular activity verified!",
      toastType: "success",
      requireText: false,
      btnStyle: "background:#16a34a;color:#fff;border:none;",
    },
    REJECTED: {
      title: "Reject activity",
      subtitle: "Explain why this submission cannot be accepted.",
      label: "Rejection remarks",
      defaultText: "Insufficient proof. Please upload a clearer certificate.",
      confirmLabel: "Reject submission",
      iconBg: "#fee2e2",
      iconColor: "#991b1b",
      icon: "\u2715",
      toast: "Activity rejected with remarks.",
      toastType: "default",
      requireText: true,
      btnStyle: "background:#dc2626;color:#fff;border:none;",
    },
    NEEDS_STUDENT_ACTION: {
      title: "Request correction",
      subtitle: "Tell the student what needs to be fixed.",
      label: "Correction instructions",
      defaultText: "Please re-upload the official certificate with your name visible.",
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
      subtitle: "Optional note while you cross-check records.",
      label: "Review note (optional)",
      defaultText: "Picked up for review against club / sports records.",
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

  function matchesFilter(sub, filter) {
    if (!filter || filter === "ALL") return true;
    if (filter === "PENDING_REVIEW") {
      return sub.status === "PENDING_REVIEW" || sub.status === "UNDER_REVIEW";
    }
    return sub.status === filter;
  }

  function isActionable(st) {
    return st === "PENDING_REVIEW" || st === "UNDER_REVIEW" || st === "NEEDS_STUDENT_ACTION";
  }

  function statusBadge(status) {
    var map = {
      VERIFIED: { bg: "#dcfce7", color: "#166534", label: "VERIFIED" },
      PENDING_REVIEW: { bg: "#fef3c7", color: "#92400e", label: "PENDING REVIEW" },
      REJECTED: { bg: "#fee2e2", color: "#991b1b", label: "REJECTED" },
      NEEDS_STUDENT_ACTION: { bg: "#ffedd5", color: "#9a3412", label: "NEEDS CORRECTION" },
      UNDER_REVIEW: { bg: "#e0f2fe", color: "#0369a1", label: "UNDER REVIEW" },
    };
    var sc = map[status] || map.PENDING_REVIEW;
    return (
      '<span class="tag" style="background:' +
      sc.bg +
      ";color:" +
      sc.color +
      ';font-weight:600;padding:4px 10px;border-radius:6px;">' +
      sc.label +
      "</span>"
    );
  }

  function openModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    if (el.parentNode !== document.documentElement) {
      document.documentElement.appendChild(el);
    }
    el.hidden = false;
    el.removeAttribute("hidden");
    el.setAttribute("aria-hidden", "false");
    document.body.classList.add("s360-modal-open");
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
    el.style.display = "none";
    var a = document.getElementById("co-faculty-modal");
    var b = document.getElementById("co-submit-modal");
    if (a && a.hidden && b && b.hidden) {
      document.body.classList.remove("s360-modal-open");
    }
  }

  function openFacultyModal(subId, action) {
    var meta = ACTION_META[action];
    if (!meta) return;
    var list = DB.getCocurricularSubmissions() || [];
    var sub = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === subId) {
        sub = list[i];
        break;
      }
    }
    var student = sub ? DB.getStudent(sub.studentId) : null;
    pendingAction = { subId: subId, action: action };
    document.getElementById("co-faculty-modal-title").textContent = meta.title;
    document.getElementById("co-faculty-modal-subtitle").textContent = meta.subtitle;
    document.getElementById("co-faculty-modal-label").textContent = meta.label;
    document.getElementById("co-faculty-modal-doc").textContent = sub
      ? sub.activityType + " · " + sub.title
      : "Selected activity";
    document.getElementById("co-faculty-modal-student").textContent = student ? student.name : "";
    var icon = document.getElementById("co-faculty-modal-icon");
    icon.textContent = meta.icon;
    icon.style.background = meta.iconBg;
    icon.style.color = meta.iconColor;
    var ta = document.getElementById("co-faculty-modal-remarks");
    ta.value = meta.defaultText;
    ta.style.borderColor = "";
    document.getElementById("co-faculty-modal-error").hidden = true;
    var confirmBtn = document.getElementById("co-faculty-modal-confirm");
    confirmBtn.textContent = meta.confirmLabel;
    confirmBtn.setAttribute("style", meta.btnStyle + "padding:8px 14px;border-radius:8px;font-weight:600;cursor:pointer;");
    openModal("co-faculty-modal");
  }

  function confirmFacultyAction() {
    if (!pendingAction) return;
    var meta = ACTION_META[pendingAction.action];
    var ta = document.getElementById("co-faculty-modal-remarks");
    var remarks = (ta.value || "").trim();
    if (meta.requireText && !remarks) {
      document.getElementById("co-faculty-modal-error").hidden = false;
      ta.style.borderColor = "#dc2626";
      return;
    }
    DB.updateCocurricularSubmission(pendingAction.subId, {
      status: pendingAction.action,
      facultyReview: {
        facultyId: session.facultyId || "fac-001",
        facultyName: session.name,
        action: pendingAction.action,
        remarks: remarks || meta.defaultText,
        reviewedAt: new Date().toISOString(),
      },
    });
    closeModal("co-faculty-modal");
    pendingAction = null;
    Nav.showToast(meta.toast, meta.toastType);
    render();
  }

  function studentMatchesSearch(s, q) {
    if (!q) return true;
    var blob = [s.name, s.id, s.apaarId, s.univRoll, s.phone]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return blob.indexOf(q.toLowerCase().trim()) !== -1;
  }

  function render() {
    var role = session.role;
    var studentId = Session.getViewingStudentId();
    var student = DB.getStudent(studentId);
    if (!student) {
      contentEl.innerHTML = '<div class="card card-pad"><p class="muted">No student selected.</p></div>';
      return;
    }

    if (role === "student") {
      topbarActionMount.innerHTML =
        '<button class="btn btn-primary" type="button" id="co-open-submit">' +
        '<i data-lucide="plus" class="icon" style="width:15px;height:15px;"></i> Submit Activity</button>';
    } else {
      topbarActionMount.innerHTML = "";
    }

    var facultyId = session.facultyId || "fac-001";
    var facultyQueue = role === "faculty" ? DB.getCocurricularForFaculty(facultyId) : [];
    if (role === "faculty" && searchQuery) {
      facultyQueue = facultyQueue.filter(function (sub) {
        var st = DB.getStudent(sub.studentId);
        return st && studentMatchesSearch(st, searchQuery);
      });
    }
    facultyQueue = facultyQueue.slice().sort(function (a, b) {
      return new Date(b.submissionDate) - new Date(a.submissionDate);
    });
    var queueVisible =
      role === "faculty"
        ? facultyQueue.filter(function (s) {
            return queueFilter === "ACTIONABLE" ? isActionable(s.status) : true;
          })
        : [];

    var allSubs = DB.getCocurricularForStudent(student.id).slice();
    allSubs.sort(function (a, b) {
      return new Date(b.submissionDate) - new Date(a.submissionDate);
    });
    var submissions = allSubs.filter(function (s) {
      return matchesFilter(s, statusFilter);
    });

    function countFor(id) {
      if (id === "ALL") return allSubs.length;
      return allSubs.filter(function (s) {
        return matchesFilter(s, id);
      }).length;
    }

    var html = "";

    if (role === "faculty") {
      var actionableN = facultyQueue.filter(function (s) {
        return isActionable(s.status);
      }).length;
      html +=
        '<div class="ar-search-card"><div class="ar-search-label">Find student</div>' +
        '<div class="ar-search-row"><div class="ar-search-field">' +
        '<input type="search" id="co-search" placeholder="Name, APAAR ID, roll no., or student ID" value="' +
        (searchQuery || "").replace(/"/g, "&quot;") +
        '" style="width:100%;padding:10px 12px;border:1px solid #e2e8f0;border-radius:10px;font-size:13.5px;box-sizing:border-box;"/>' +
        "</div></div></div>";

      html +=
        '<div class="ar-queue"><div class="ar-queue-head"><div class="ar-queue-title-row">' +
        '<div class="ar-queue-icon"><i data-lucide="trophy" class="icon" style="width:18px;height:18px;"></i></div>' +
        "<div><h3>Co-curricular verification queue</h3>" +
        "<p>All mentee activity submissions — click a row to open that student</p></div></div>" +
        '<div class="ar-queue-controls">' +
        '<button type="button" class="ar-chip co-queue-scope ' +
        (queueFilter === "ACTIONABLE" ? "active" : "") +
        '" data-scope="ACTIONABLE">Needs action (' +
        actionableN +
        ")</button>" +
        '<button type="button" class="ar-chip co-queue-scope ' +
        (queueFilter === "ALL" ? "active" : "") +
        '" data-scope="ALL">All (' +
        facultyQueue.length +
        ")</button></div></div>";

      if (!queueVisible.length) {
        html += '<div class="ar-empty">No co-curricular requests match this view.</div>';
      } else {
        html +=
          '<div style="overflow-x:auto;"><table class="ar-table"><thead><tr>' +
          "<th>Student</th><th>Activity</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>";
        for (var qi = 0; qi < queueVisible.length; qi++) {
          var qsub = queueVisible[qi];
          var qst = DB.getStudent(qsub.studentId);
          if (!qst) continue;
          var selected = qst.id === student.id;
          html +=
            '<tr class="co-queue-row' +
            (selected ? " is-selected" : "") +
            '" data-student-id="' +
            qst.id +
            '">' +
            '<td><div class="ar-stu">' +
            DB.getAvatarHtml(qst, "width:32px;height:32px;font-size:12px;") +
            '<div><div class="ar-stu-name">' +
            qst.name +
            '</div><div class="ar-stu-course">' +
            (qst.education ? qst.education.course : "") +
            "</div></div></div></td>" +
            "<td><div class=\"ar-doc-title\">" +
            qsub.title +
            '</div><div class="ar-doc-sub">' +
            qsub.activityType +
            " · " +
            (qsub.outcome || qsub.role) +
            "</div></td>" +
            '<td class="ar-date">' +
            (qsub.date || "") +
            "</td>" +
            "<td>" +
            statusBadge(qsub.status) +
            "</td>" +
            '<td><a class="ar-view-btn co-view-btn" href="' +
            studentActivitiesUrl(qst.id) +
            '" data-student-id="' +
            qst.id +
            '">View</a></td></tr>';
        }
        html += "</tbody></table></div>";
      }
      html += "</div>";
      html +=
        '<div class="ar-open-strip"><span class="label">Open profile:</span><span class="name">' +
        student.name +
        "</span></div>";
    }

    var verifiedN = allSubs.filter(function (s) {
      return s.status === "VERIFIED";
    }).length;
    var pendingN = allSubs.filter(function (s) {
      return isActionable(s.status);
    }).length;

    html +=
      '<div class="card card-pad" style="margin-bottom:16px;">' +
      '<div class="flex items-center gap-16" style="margin-bottom:12px;">' +
      DB.getAvatarHtml(student, "width:48px;height:48px;font-size:16px;") +
      "<div><h3 style=\"margin:0;font-size:16px;\">" +
      student.name +
      '</h3><div class="small muted">' +
      student.education.course +
      " · " +
      student.education.year +
      "</div></div></div>" +
      '<div class="flex gap-8 wrap">' +
      '<span class="tag" style="background:#e0f2fe;color:#0369a1;">Total: ' +
      allSubs.length +
      "</span>" +
      '<span class="tag" style="background:#dcfce7;color:#166534;">Verified: ' +
      verifiedN +
      "</span>" +
      '<span class="tag" style="background:#fef3c7;color:#92400e;">Pending: ' +
      pendingN +
      "</span></div></div>";

    // Filters + list
    html +=
      '<div class="card" id="co-activity-submissions" style="padding:0;overflow:hidden;">' +
      '<div style="padding:16px 18px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
      "<div><h3 style=\"margin:0;font-size:15px;\">Activity submissions</h3>" +
      '<p class="small muted" style="margin:2px 0 0;">Faculty-verified co-curricular record for ' +
      student.name +
      "</p></div>" +
      (role === "student"
        ? '<button class="btn btn-sm btn-primary" type="button" id="co-inline-submit">+ New Activity</button>'
        : "") +
      "</div>" +
      '<div style="padding:12px 18px;border-bottom:1px solid #e2e8f0;display:flex;flex-wrap:wrap;gap:8px;background:#f8fafc;">' +
      '<span class="small muted" style="font-weight:600;">Filter:</span>';

    for (var fi = 0; fi < FILTERS.length; fi++) {
      var f = FILTERS[fi];
      var active = statusFilter === f.id;
      html +=
        '<button type="button" class="btn btn-sm co-filter-chip" data-filter="' +
        f.id +
        '" style="border-radius:999px;padding:5px 12px;font-size:12px;font-weight:600;cursor:pointer;border:1px solid ' +
        (active ? "#4f46e5" : "#e2e8f0") +
        ";background:" +
        (active ? "#eef2ff" : "#fff") +
        ";color:" +
        (active ? "#4f46e5" : "#0f172a") +
        ';">' +
        f.label +
        " (" +
        countFor(f.id) +
        ")</button>";
    }
    html += '</div><div style="padding:18px;">';

    if (!allSubs.length) {
      html +=
        '<div class="text-center" style="padding:32px 0;"><p class="muted">No co-curricular activities submitted yet.</p>' +
        (role === "student"
          ? '<button class="btn btn-primary btn-sm" type="button" id="co-empty-submit" style="margin-top:10px;">Submit your first activity</button>'
          : "") +
        "</div>";
    } else if (!submissions.length) {
      html += '<div class="text-center" style="padding:24px 0;"><p class="muted">No activities match this filter.</p></div>';
    } else {
      for (var si = 0; si < submissions.length; si++) {
        var sub = submissions[si];
        var actionable =
          role === "faculty" && isActionable(sub.status);
        html +=
          '<div style="border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:12px;background:#fff;">' +
          '<div class="flex justify-between items-center" style="margin-bottom:10px;flex-wrap:wrap;gap:8px;">' +
          "<div><h4 style=\"margin:0;font-size:15px;\">" +
          sub.title +
          '</h4><div class="small muted">' +
          sub.activityType +
          " · " +
          sub.organization +
          " · " +
          (sub.role || "") +
          "</div></div>" +
          statusBadge(sub.status) +
          "</div>" +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;background:#f8fafc;padding:12px;border-radius:8px;font-size:13px;">' +
          "<div><span class=\"muted\">Date:</span> <strong>" +
          (sub.date || "—") +
          "</strong></div>" +
          "<div><span class=\"muted\">Outcome:</span> <strong>" +
          (sub.outcome || "—") +
          "</strong></div>" +
          "<div><span class=\"muted\">Proof:</span> <a href=\"" +
          DB.cocurricularProofUrl(sub.id) +
          '" class="co-doc-link doc-preview-link" data-sub-id="' +
          escapeHtml(sub.id) +
          '" data-file-name="' +
          escapeHtml(sub.fileName || "") +
          "\">" +
          escapeHtml(sub.fileName || "document.pdf") +
          "</a></div>" +
          (sub.description
            ? '<div style="grid-column:1/-1;"><span class="muted">Description:</span> ' + sub.description + "</div>"
            : "") +
          "</div>";

        if (sub.facultyReview) {
          html +=
            '<div style="margin-top:10px;font-size:13px;"><strong>Faculty Review (' +
            sub.facultyReview.facultyName +
            "):</strong>" +
            '<p style="margin:6px 0 0;padding:8px 12px;border-radius:8px;background:#f8fafc;">' +
            sub.facultyReview.remarks +
            "</p></div>";
        }

        if (actionable) {
          html +=
            '<div style="margin-top:12px;padding-top:12px;border-top:1px solid #e2e8f0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">' +
            '<span class="small muted" style="font-weight:600;">Faculty Action:</span>' +
            '<button type="button" class="co-action-btn" data-sub-id="' +
            sub.id +
            '" data-action="VERIFIED" style="background:#16a34a;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:500;">Verify</button>' +
            '<button type="button" class="co-action-btn" data-sub-id="' +
            sub.id +
            '" data-action="UNDER_REVIEW" style="background:#0284c7;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:500;">Mark Under Review</button>' +
            '<button type="button" class="co-action-btn" data-sub-id="' +
            sub.id +
            '" data-action="REJECTED" style="background:#dc2626;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:500;">Reject with Remarks</button>' +
            '<button type="button" class="co-action-btn" data-sub-id="' +
            sub.id +
            '" data-action="NEEDS_STUDENT_ACTION" style="background:#ea580c;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:500;">Request Correction</button>' +
            "</div>";
        }
        html += "</div>";
      }
    }
    html += "</div></div>";
    contentEl.innerHTML = html;

    // bindings
    var openBtn = document.getElementById("co-open-submit");
    if (openBtn) openBtn.onclick = function () {
      openModal("co-submit-modal");
    };
    var inlineBtn = document.getElementById("co-inline-submit");
    if (inlineBtn) inlineBtn.onclick = function () {
      openModal("co-submit-modal");
    };
    var emptyBtn = document.getElementById("co-empty-submit");
    if (emptyBtn) emptyBtn.onclick = function () {
      openModal("co-submit-modal");
    };

    document.querySelectorAll(".co-filter-chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        statusFilter = btn.getAttribute("data-filter") || "ALL";
        render();
      });
    });
    document.querySelectorAll(".co-queue-scope").forEach(function (btn) {
      btn.addEventListener("click", function () {
        queueFilter = btn.getAttribute("data-scope") || "ACTIONABLE";
        render();
      });
    });
    document.querySelectorAll(".co-queue-row").forEach(function (row) {
      row.addEventListener("click", function (ev) {
        if (ev.target.closest("a, button")) return;
        var sid = row.getAttribute("data-student-id");
        if (!sid) return;
        window.location.assign(studentActivitiesUrl(sid));
      });
    });
    document.querySelectorAll(".co-action-btn").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        openFacultyModal(btn.getAttribute("data-sub-id"), btn.getAttribute("data-action"));
      });
    });
    document.querySelectorAll(".co-doc-link").forEach(function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        openProofPreview(a.getAttribute("data-sub-id"), a.getAttribute("data-file-name"), a);
      });
    });
    var search = document.getElementById("co-search");
    if (search) {
      search.addEventListener("input", function (ev) {
        searchQuery = ev.target.value || "";
        clearTimeout(window.__coSearchT);
        window.__coSearchT = setTimeout(function () {
          render();
        }, 200);
      });
    }
    if (window.lucide) lucide.createIcons();
    if (window.location.hash === "#co-activity-submissions") {
      document.getElementById("co-activity-submissions").scrollIntoView();
      var url = new URL(window.location.href);
      url.hash = "";
      window.history.replaceState(null, "", url.href);
    }
  }

  // modal close wiring
  document.querySelectorAll("[data-close='co-faculty']").forEach(function (el) {
    el.addEventListener("click", function () {
      closeModal("co-faculty-modal");
      pendingAction = null;
    });
  });
  document.querySelectorAll("[data-close='co-submit']").forEach(function (el) {
    el.addEventListener("click", function () {
      closeModal("co-submit-modal");
    });
  });
  document.getElementById("co-faculty-modal-confirm").addEventListener("click", confirmFacultyAction);

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    closeModal("co-faculty-modal");
    closeModal("co-submit-modal");
    closeProofPreview();
    pendingAction = null;
  });
  document.querySelectorAll("[data-close-co-proof-preview]").forEach(function (el) {
    el.addEventListener("click", closeProofPreview);
  });

  // dropzone
  (function () {
    var zone = document.getElementById("co-dropzone");
    var input = document.getElementById("co-file");
    var label = document.getElementById("co-file-label");
    if (!zone || !input) return;
    function setName() {
      if (input.files && input.files[0]) {
        label.textContent = input.files[0].name;
        zone.classList.add("has-file");
      } else {
        label.textContent = "Drag & drop your file here";
        zone.classList.remove("has-file");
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
      if (e.dataTransfer && e.dataTransfer.files[0]) {
        try {
          input.files = e.dataTransfer.files;
        } catch (err) {}
        setName();
      }
    });
  })();

  document.getElementById("co-submit-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var studentId = Session.getViewingStudentId();
    var fileInput = document.getElementById("co-file");
    var file = fileInput.files && fileInput.files[0];
    if (!file) {
      Nav.showToast("Choose a proof document before submitting.", "error");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      Nav.showToast("File must be 10 MB or smaller.", "error");
      return;
    }
    var submitButton = e.currentTarget.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "Submitting…";
    try {
      await DB.addCocurricularSubmission({
        id: "co-" + Date.now(),
        studentId: studentId,
        activityType: document.getElementById("co-type").value,
        title: document.getElementById("co-title").value,
        organization: document.getElementById("co-org").value,
        role: document.getElementById("co-role").value,
        date: document.getElementById("co-date").value,
        outcome: document.getElementById("co-outcome").value,
        description: document.getElementById("co-desc").value,
        fileName: file.name,
        status: "PENDING_REVIEW",
        submissionDate: new Date().toISOString(),
        facultyReview: null,
      }, file);
      Nav.showToast("Co-curricular activity submitted for mentor verification!", "success");
      closeModal("co-submit-modal");
      document.getElementById("co-submit-form").reset();
      render();
    } catch (error) {
      Nav.showToast(`Couldn't submit the activity: ${error.message}`, "error");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Submit for Verification";
    }
  });

  render();
})();
