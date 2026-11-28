/**
 * Client-side skill extraction & matching for Student360.
 * Uses skills dictionary + aliases. PDF text via pdf.js when available.
 */
(function (global) {
  "use strict";

  var FALLBACK_SKILLS = [
    "Python", "Java", "C++", "C", "C#", "JavaScript", "TypeScript", "SQL", "HTML", "CSS",
    "React", "Angular", "Vue", "Node.js", "Express", "Django", "Flask", "Spring", "FastAPI",
    "Machine Learning", "Deep Learning", "Artificial Intelligence", "NLP", "Computer Vision",
    "Data Analysis", "Data Science", "Pandas", "NumPy", "Scikit-learn", "TensorFlow", "PyTorch",
    "Excel", "Tableau", "Power BI", "R", "MATLAB", "Git", "Docker", "Kubernetes", "AWS", "Azure",
    "GCP", "MongoDB", "MySQL", "PostgreSQL", "Redis", "Linux", "Bash", "Communication",
    "Leadership", "Problem Solving", "Agile", "Scrum", "REST API", "GraphQL", "Hadoop", "Spark",
    "Kafka", "Selenium", "JUnit", "Pytest", "CI/CD", "Jenkins", "Figma", "UI/UX", "Android",
    "Kotlin", "Swift", "Go", "Rust", "PHP", "Ruby", "Scala", "ETL", "Statistics"
  ];

  var SKILL_LIST = FALLBACK_SKILLS.slice();
  var ALIASES = {
    python: "Python", py: "Python", python3: "Python",
    ml: "Machine Learning", "machine learning": "Machine Learning", "machine-learning": "Machine Learning",
    dl: "Deep Learning", "deep learning": "Deep Learning",
    ai: "Artificial Intelligence", "artificial intelligence": "Artificial Intelligence",
    nlp: "NLP", "natural language processing": "NLP",
    js: "JavaScript", javascript: "JavaScript",
    ts: "TypeScript", typescript: "TypeScript",
    node: "Node.js", nodejs: "Node.js", "node.js": "Node.js",
    "c++": "C++", cpp: "C++", "c#": "C#", csharp: "C#",
    "scikit-learn": "Scikit-learn", sklearn: "Scikit-learn",
    tf: "TensorFlow", tensorflow: "TensorFlow",
    torch: "PyTorch", pytorch: "PyTorch",
    postgres: "PostgreSQL", postgresql: "PostgreSQL",
    mongo: "MongoDB", mongodb: "MongoDB",
    k8s: "Kubernetes",
    "power bi": "Power BI", powerbi: "Power BI",
    rest: "REST API", "rest api": "REST API", restful: "REST API"
  };
  var ready = null;
  var loaded = false;

  function loadDictionaries() {
    if (ready) return ready;
    ready = Promise.all([
      fetch("data/skills.json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }),
      fetch("data/skill_aliases.json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    ]).then(function (pair) {
      var skills = pair[0];
      var aliases = pair[1];
      var set = {};
      FALLBACK_SKILLS.forEach(function (s) { set[s] = true; });
      Object.keys(skills || {}).forEach(function (cat) {
        (skills[cat] || []).forEach(function (s) { set[String(s)] = true; });
      });
      SKILL_LIST = Object.keys(set).sort(function (a, b) { return b.length - a.length; });
      ALIASES = Object.assign({}, ALIASES, aliases || {});
      loaded = true;
      return true;
    });
    return ready;
  }

  function textHasSkill(haystackLower, skillLower) {
    if (!skillLower) return false;
    var idx = 0;
    while (true) {
      var i = haystackLower.indexOf(skillLower, idx);
      if (i < 0) return false;
      var before = i === 0 ? " " : haystackLower.charAt(i - 1);
      var after = i + skillLower.length >= haystackLower.length ? " " : haystackLower.charAt(i + skillLower.length);
      var okBefore = !/[a-z0-9]/i.test(before);
      var okAfter = !/[a-z0-9]/i.test(after);
      if (okBefore && okAfter) return true;
      idx = i + 1;
    }
  }

  function extractSkillsFromText(text) {
    if (!text || !String(text).trim()) return [];
    var lower = String(text).toLowerCase();
    var found = {};

    Object.keys(ALIASES)
      .sort(function (a, b) { return b.length - a.length; })
      .forEach(function (alias) {
        if (textHasSkill(lower, alias.toLowerCase())) {
          var canon = ALIASES[alias];
          found[canon] = true;
        }
      });

    SKILL_LIST.forEach(function (skill) {
      if (textHasSkill(lower, skill.toLowerCase())) {
        found[skill] = true;
      }
    });

    return Object.keys(found).sort(function (a, b) { return a.localeCompare(b); });
  }

  function computeAtsScore(text, extractedSkills) {
    var raw = String(text || "");
    var t = raw.toLowerCase();
    var skills = extractedSkills || [];
    var len = raw.trim().length;

    if (len < 40) {
      return {
        score: Math.min(15, skills.length * 3),
        breakdown: [
          { id: "text", label: "Readable resume text extracted", weight: 40, passed: false },
          { id: "keywords", label: "Skill keywords found", weight: 30, passed: skills.length > 0 },
          { id: "sections", label: "Section structure detected", weight: 30, passed: false }
        ],
        skillCount: skills.length,
        warning: len === 0
          ? "No text could be read from this file. Try a text-based PDF or paste the resume text."
          : "Very little text extracted — PDF may be scanned. Paste text for better results."
      };
    }

    var checks = [
      { id: "contact", label: "Contact info", weight: 10, ok: /@|phone|email|linkedin|mobile|\+?\d[\d\s\-()]{8,}/i.test(raw) },
      { id: "education", label: "Education section", weight: 12, ok: /education|bachelor|b\.?\s?tech|b\.?\s?e\.?|university|college|degree|master|m\.?\s?tech|cgpa|gpa/i.test(t) },
      { id: "experience", label: "Experience / projects", weight: 15, ok: /experience|project|internship|worked|developed|built|intern|freelance/i.test(t) },
      { id: "skills", label: "Skills section", weight: 12, ok: /skills|technologies|tech stack|proficienc|technical skills|tools/i.test(t) || skills.length >= 3 },
      { id: "action", label: "Action verbs", weight: 10, ok: /developed|implemented|designed|led|built|created|optimized|achieved|improved|managed|engineered/i.test(t) },
      { id: "metrics", label: "Quantified impact", weight: 8, ok: /\d+\s*%|\d+\+|increased|reduced|improved by|users|customers/i.test(t) },
      { id: "length", label: "Readable length", weight: 8, ok: len >= 300 && len <= 20000 },
      { id: "format", label: "Clean text structure", weight: 5, ok: len > 100 && !/\t{4,}|_{8,}/.test(raw) },
      { id: "keywords", label: "Skill keywords density", weight: 12, ok: skills.length >= 4 },
      { id: "keywords2", label: "Multiple skills detected", weight: 8, ok: skills.length >= 8 }
    ];

    var score = 0;
    var breakdown = checks.map(function (c) {
      if (c.ok) score += c.weight;
      return { id: c.id, label: c.label, weight: c.weight, passed: !!c.ok };
    });
    score = Math.min(100, score + Math.min(10, skills.length));
    return { score: score, breakdown: breakdown, skillCount: skills.length, warning: null };
  }

  function matchSkills(studentSkillNames, requiredSkills, threshold) {
    threshold = threshold == null ? 0.5 : threshold;
    var student = (studentSkillNames || []).map(String);
    var required = (requiredSkills || []).map(String);
    if (!required.length) return { matched: [], gaps: [], match_percentage: 0 };

    var matched = [];
    var gaps = [];
    required.forEach(function (req) {
      var reqL = req.toLowerCase();
      var best = null;
      var bestScore = 0;
      student.forEach(function (s) {
        var sL = s.toLowerCase();
        var sc = 0;
        if (sL === reqL) sc = 1;
        else if (sL.indexOf(reqL) >= 0 || reqL.indexOf(sL) >= 0) sc = 0.85;
        else {
          var a = sL.split(/[^a-z0-9+#.]+/).filter(Boolean);
          var b = reqL.split(/[^a-z0-9+#.]+/).filter(Boolean);
          var inter = 0;
          a.forEach(function (x) { if (b.indexOf(x) >= 0) inter++; });
          var union = a.length + b.length - inter || 1;
          sc = inter / union;
        }
        if (sc > bestScore) { bestScore = sc; best = s; }
      });
      if (best && bestScore >= threshold) {
        matched.push({ skill: req, matched_with: best, score: Math.round(bestScore * 1000) / 1000 });
      } else {
        gaps.push({ skill: req, closest_student_skill: best, closest_score: Math.round(bestScore * 1000) / 1000 });
      }
    });
    return {
      matched: matched,
      gaps: gaps,
      match_percentage: Math.round((matched.length / required.length) * 1000) / 10
    };
  }

  function rankStudentsForJd(jdText, students) {
    var required = extractSkillsFromText(jdText);
    var ranked = (students || []).map(function (stu) {
      var names = (stu.skills || []).map(function (s) { return s.name; });
      var result = matchSkills(names, required, 0.5);
      var fit = typeof DB !== "undefined" && DB.computeGoalFitIndex ? DB.computeGoalFitIndex(stu) : 0;
      var composite = Math.round(result.match_percentage * 0.7 + fit * 0.3);
      return { student: stu, requiredSkills: required, match: result, fitIndex: fit, composite: composite };
    });
    ranked.sort(function (a, b) {
      return b.composite - a.composite || b.match.match_percentage - a.match.match_percentage;
    });
    return { requiredSkills: required, ranked: ranked };
  }

  function getPdfJs() {
    return global.pdfjsLib || global.pdfjs || null;
  }

  function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error("No file selected"));
      var name = (file.name || "").toLowerCase();
      var type = file.type || "";

      if (name.indexOf(".txt") === name.length - 4 || name.indexOf(".md") === name.length - 3 || type === "text/plain") {
        var reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result || "")); };
        reader.onerror = function () { reject(new Error("Could not read text file")); };
        reader.readAsText(file);
        return;
      }

      if (name.indexOf(".pdf") === name.length - 4 || type === "application/pdf") {
        var pdfjs = getPdfJs();
        if (!pdfjs) {
          reject(new Error("PDF engine not loaded. Paste resume text, or refresh the page."));
          return;
        }
        var r2 = new FileReader();
        r2.onload = async function () {
          try {
            if (pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
              pdfjs.GlobalWorkerOptions.workerSrc =
                "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
            }
            var data = new Uint8Array(r2.result);
            var pdf = await pdfjs.getDocument({ data: data }).promise;
            var text = "";
            var maxPages = Math.min(pdf.numPages, 15);
            for (var i = 1; i <= maxPages; i++) {
              var page = await pdf.getPage(i);
              var content = await page.getTextContent();
              text += content.items.map(function (it) { return it.str; }).join(" ") + "\n";
            }
            text = text.replace(/\s+/g, " ").trim();
            if (!text || text.length < 20) {
              reject(new Error("This PDF has little or no selectable text (likely scanned). Paste the resume text below."));
              return;
            }
            resolve(text);
          } catch (e) {
            reject(new Error("PDF parse failed: " + (e.message || "unknown error")));
          }
        };
        r2.onerror = function () { reject(new Error("Could not read PDF file")); };
        r2.readAsArrayBuffer(file);
        return;
      }

      reject(new Error("Unsupported file type. Use PDF or TXT, or paste text."));
    });
  }

  global.SkillAnalyzer = {
    load: loadDictionaries,
    extractSkillsFromText: extractSkillsFromText,
    computeAtsScore: computeAtsScore,
    matchSkills: matchSkills,
    rankStudentsForJd: rankStudentsForJd,
    readFileAsText: readFileAsText,
    isLoaded: function () { return loaded; }
  };
})(window);
