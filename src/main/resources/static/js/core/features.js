/* ============================================================
   Feature stages: show the project round by round.

     0 = MVP        1 = Round 1        2 = Round 2        3 = Final

   Change DEFAULT_STAGE below for the build you present, or switch
   live during a demo by opening any page with ?stage=0 / 1 / 2 / 3
   (the choice is remembered in this browser until you change it).
   ============================================================ */
(function (global) {
  "use strict";

  const DEFAULT_STAGE = 1; // locked for this folder
  const STORAGE_KEY = "spp_feature_stage";

  // Which stage each page / feature first appears in.
  const FEATURE_STAGE = {
    // MVP: one centralised digital portfolio
    home: 0,
    profile: 0,
    resume: 0,

    // Round 1: skill intelligence + opportunity matching
    skillgraph: 1,
    roadmap: 1,
    opportunities: 1,
    resumeAnalyzer: 1, // resume upload → skills extracted → profile built (no manual skill entry)
    atsScore: 2, // ATS compatibility score of the resume

    // Round 2: mentorship + verified records + faculty insight
    meetings: 2,
    assign: 2,
    academic: 2,
    cocurricular: 2,
    analytics: 1, // moved to Round 1: at-risk detection is ready for Mentor Round 1
    inequalityDetector: 1, // moved to Round 1 with at-risk detection // "peers with similar skills applied far more" banner on Opportunities

    // Final: AI + industry
    tutor: 3,
    recruiter: 3, // Talent Search page + recruiter role
    googleSignIn: 3,
  };

  const STAGE_NAMES = ["Round 1", "Round 1", "Round 2", "Final Round"]; // MVP is merged into Round 1

  function readStage() {
    return DEFAULT_STAGE; // this copy always shows one round; ?stage= is ignored
    try {
      const fromUrl = new URLSearchParams(global.location.search).get("stage");
      if (fromUrl !== null && /^[0-3]$/.test(fromUrl)) {
        localStorage.setItem(STORAGE_KEY, fromUrl);
        return Number(fromUrl);
      }
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null && /^[0-3]$/.test(saved)) return Number(saved);
    } catch (e) {}
    return DEFAULT_STAGE;
  }

  const stage = readStage();

  function on(key) {
    if (!(key in FEATURE_STAGE)) return true; // unknown keys are never hidden
    return FEATURE_STAGE[key] <= stage;
  }

  global.Features = { stage, stageName: STAGE_NAMES[stage], on, FEATURE_STAGE };
})(window);
