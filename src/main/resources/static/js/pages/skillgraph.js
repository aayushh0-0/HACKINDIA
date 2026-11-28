(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "skillgraph",
    title: "Skill Graph & Index",
    allowedRoles: ["student", "parent", "faculty"],
  });
  if (!session) return;

  const switcherMount = document.getElementById("switcher-mount");
  let radarChart = null;
  let ringChart = null;

  const bandColor = { strong: "#17845a", moderate: "#b7791f", weak: "#c0392b" };

  /** Ensure student always has a usable skills array (repairs empty localStorage overrides). */
  function getSkills(student) {
    if (student && Array.isArray(student.skills) && student.skills.length > 0) {
      return student.skills.map((s) => ({
        name: s.name,
        proficiency: Math.max(0, Math.min(100, Number(s.proficiency) || 0)),
      }));
    }
    // Rebuild from career goal if skills were wiped / missing
    const goal = student ? DB.getGoal(student.goalId) : null;
    if (goal && goal.requiredSkills) {
      return goal.requiredSkills.map((rs, i) => ({
        name: rs.skill,
        proficiency: [72, 58, 45, 38, 64, 70][i % 6],
      }));
    }
    return [
      { name: "Core Skill", proficiency: 50 },
      { name: "Supporting Skill", proficiency: 40 },
    ];
  }

  function fitIndexFor(student, skills) {
    const goal = DB.getGoal(student.goalId);
    if (!goal || !goal.requiredSkills || !goal.requiredSkills.length) {
      if (!skills.length) return 0;
      return Math.round(skills.reduce((s, x) => s + x.proficiency, 0) / skills.length);
    }
    const total = goal.requiredSkills.reduce((sum, rs) => {
      const s = skills.find((sk) => sk.name === rs.skill);
      return sum + (s ? s.proficiency : 0);
    }, 0);
    return Math.round(total / goal.requiredSkills.length);
  }

  /** Prefer career-goal skills + top proficiency; cap labels to avoid overcrowding. */
  function skillsForRadar(skills, student) {
    const list = (skills || []).slice();
    const goal = student && DB.getGoal(student.goalId);
    const required = goal ? goal.requiredSkills.map((r) => r.skill) : [];
    // Keep goal skills first, then highest proficiency others
    const byName = {};
    list.forEach((s) => { byName[s.name] = s; });
    const ordered = [];
    required.forEach((name) => {
      if (byName[name]) ordered.push(byName[name]);
    });
    list
      .slice()
      .sort((a, b) => b.proficiency - a.proficiency)
      .forEach((s) => {
        if (!ordered.find((x) => x.name === s.name)) ordered.push(s);
      });
    // Cap at 12 axes for readability
    return ordered.slice(0, 12);
  }

  /** Pure SVG radar — used when Chart.js is unavailable or fails. */
  function drawSvgRadar(container, skills) {
    const n = skills.length;
    const size = 380;
    const cx = size / 2;
    const cy = size / 2;
    const maxR = size * 0.36;
    if (n < 3) {
      container.innerHTML = `<p class="small muted" style="text-align:center;padding:40px 0;">Need at least 3 skills for the radar graph.</p>`;
      return;
    }

    const angleAt = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const pt = (i, pct) => {
      const a = angleAt(i);
      const r = (pct / 100) * maxR;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };

    let grid = "";
    [25, 50, 75, 100].forEach((pct) => {
      const pts = [];
      for (let i = 0; i < n; i++) pts.push(pt(i, pct).join(","));
      grid += `<polygon points="${pts.join(" ")}" fill="none" stroke="#e7e8ec" stroke-width="1"/>`;
    });

    let axes = "";
    let labels = "";
    for (let i = 0; i < n; i++) {
      const [x, y] = pt(i, 100);
      axes += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#e7e8ec" stroke-width="1"/>`;
      const [lx, ly] = pt(i, 118);
      const anchor = Math.abs(lx - cx) < 8 ? "middle" : lx > cx ? "start" : "end";
      labels += `<text x="${lx}" y="${ly}" text-anchor="${anchor}" dominant-baseline="middle" font-size="10.5" font-weight="600" fill="#16181d" font-family="Inter,sans-serif">${skills[i].name}</text>`;
    }

    const dataPts = skills.map((s, i) => pt(i, s.proficiency).join(",")).join(" ");
    let dots = "";
    skills.forEach((s, i) => {
      const [x, y] = pt(i, s.proficiency);
      const c = bandColor[DB.bandLabel(s.proficiency)] || "#4f46e5";
      dots += `<circle cx="${x}" cy="${y}" r="4.5" fill="${c}" stroke="#fff" stroke-width="2"/>`;
    });

    container.innerHTML = `
      <svg viewBox="0 0 ${size} ${size}" width="100%" height="100%" style="max-height:340px;display:block;margin:0 auto;">
        ${grid}
        ${axes}
        <polygon points="${dataPts}" fill="rgba(79,70,229,0.15)" stroke="#4f46e5" stroke-width="2" stroke-linejoin="round"/>
        ${dots}
        ${labels}
      </svg>`;
  }

  function drawSvgRing(container, fitIndex, color) {
    const size = 150;
    const stroke = 14;
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const offset = c - (fitIndex / 100) * c;
    container.innerHTML = `
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="display:block;margin:0 auto;transform:rotate(-90deg);">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#f4f5f7" stroke-width="${stroke}"/>
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
          stroke-dasharray="${c}" stroke-dashoffset="${offset}" stroke-linecap="round"
          style="transition:stroke-dashoffset 0.7s ease;"/>
      </svg>`;
  }

  function renderChartsWithChartJS(skills, fitIndex, student) {
    skills = skillsForRadar(skills, student);

    const ctxRadar = document.getElementById("radar-chart");
    const ctxRing = document.getElementById("index-ring");
    if (!ctxRadar || !ctxRing || typeof Chart === "undefined") return false;

    try {
      if (radarChart) {
        radarChart.destroy();
        radarChart = null;
      }
      radarChart = new Chart(ctxRadar.getContext("2d"), {
        type: "radar",
        data: {
          labels: skills.map((s) => s.name),
          datasets: [
            {
              label: student.name,
              data: skills.map((s) => s.proficiency),
              backgroundColor: "rgba(79,70,229,0.15)",
              borderColor: "#4f46e5",
              pointBackgroundColor: skills.map((s) => bandColor[DB.bandLabel(s.proficiency)]),
              pointBorderColor: "#fff",
              pointRadius: 4,
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            r: {
              min: 0,
              max: 100,
              ticks: { stepSize: 25, backdropColor: "transparent", color: "#9a9ea6", font: { size: 10 } },
              grid: { color: "#e7e8ec" },
              angleLines: { color: "#e7e8ec" },
              pointLabels: { font: { size: 11.5, family: "Inter", weight: "600" }, color: "#16181d" },
            },
          },
          plugins: { legend: { display: false } },
        },
      });

      if (ringChart) {
        ringChart.destroy();
        ringChart = null;
      }
      const ringColor = fitIndex >= 70 ? "#17845a" : fitIndex >= 45 ? "#b7791f" : "#c0392b";
      ringChart = new Chart(ctxRing.getContext("2d"), {
        type: "doughnut",
        data: {
          datasets: [{ data: [fitIndex, Math.max(0, 100 - fitIndex)], backgroundColor: [ringColor, "#f4f5f7"], borderWidth: 0 }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "76%",
          plugins: { legend: { display: false }, tooltip: { enabled: false } },
          animation: { duration: 700 },
        },
      });
      return true;
    } catch (err) {
      console.warn("Chart.js render failed, using SVG fallback:", err);
      if (radarChart) {
        try {
          radarChart.destroy();
        } catch (e) {}
        radarChart = null;
      }
      if (ringChart) {
        try {
          ringChart.destroy();
        } catch (e) {}
        ringChart = null;
      }
      return false;
    }
  }

  function renderFallback(skills, fitIndex) {
    const radarWrap = document.getElementById("radar-chart")?.parentElement;
    const ringWrap = document.getElementById("index-ring")?.parentElement;
    if (radarWrap) {
      radarWrap.innerHTML = "";
      const box = document.createElement("div");
      box.style.cssText = "position:relative;height:340px;width:100%;";
      radarWrap.appendChild(box);
      drawSvgRadar(box, skillsForRadar(skills, student));
    }
    if (ringWrap) {
      // keep the absolute label; replace only canvas
      const canvas = document.getElementById("index-ring");
      if (canvas) canvas.remove();
      const svgHost = document.createElement("div");
      svgHost.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;";
      ringWrap.style.position = "relative";
      ringWrap.insertBefore(svgHost, ringWrap.firstChild);
      const ringColor = fitIndex >= 70 ? "#17845a" : fitIndex >= 45 ? "#b7791f" : "#c0392b";
      drawSvgRing(svgHost, fitIndex, ringColor);
    }
  }

  function render() {
    Nav.mountStudentSwitcher(switcherMount, session, () => render());

    const studentId = Session.getViewingStudentId();
    const student = DB.getStudent(studentId);
    if (!student) {
      const barsMount = document.getElementById("skill-bars");
      if (barsMount) {
        barsMount.innerHTML = `<div class="empty-state"><p class="small muted">No student selected.</p></div>`;
      }
      return;
    }

    const goal = DB.getGoal(student.goalId);
    const skills = getSkills(student);
    const fitIndex = fitIndexFor(student, skills);

    // Breakdown bars first (always work, no Chart dependency)
    const barsMount = document.getElementById("skill-bars");
    if (barsMount) {
      barsMount.innerHTML = skills
        .slice()
        .sort((a, b) => b.proficiency - a.proficiency)
        .map((s) => {
          const band = DB.bandLabel(s.proficiency);
          return `
        <div class="skill-row">
          <div class="skill-name">${s.name}</div>
          <div class="pbar-track"><div class="pbar-fill ${band}" style="width:${s.proficiency}%;"></div></div>
          <div class="skill-pct">${s.proficiency}%</div>
        </div>`;
        })
        .join("");
    }

    const labelEl = document.getElementById("index-ring-label");
    if (labelEl) labelEl.textContent = fitIndex + "%";
    const captionEl = document.getElementById("index-caption");
    if (captionEl) captionEl.textContent = `Fit for ${goal ? goal.name : "career goal"}`;

    // Restore canvas hosts if a previous fallback wiped them
    const radarParent = document.querySelector(".card.card-pad [style*='height:340px']") || document.getElementById("radar-chart")?.parentElement;
    if (radarParent && !document.getElementById("radar-chart")) {
      radarParent.innerHTML = `<canvas id="radar-chart"></canvas>`;
    }
    const ringParent = document.getElementById("index-ring-label")?.parentElement;
    if (ringParent && !document.getElementById("index-ring")) {
      const c = document.createElement("canvas");
      c.id = "index-ring";
      ringParent.insertBefore(c, ringParent.firstChild);
    }

    const ok = renderChartsWithChartJS(skills, fitIndex, student);
    if (!ok) {
      renderFallback(skills, fitIndex);
    }

    if (window.lucide) lucide.createIcons();
  }

  // If Chart.js script is still loading, wait briefly then render
  function start() {
    if (typeof Chart !== "undefined") {
      render();
      return;
    }
    let tries = 0;
    const t = setInterval(() => {
      tries++;
      if (typeof Chart !== "undefined" || tries > 20) {
        clearInterval(t);
        render();
      }
    }, 100);
  }

  start();
})();
