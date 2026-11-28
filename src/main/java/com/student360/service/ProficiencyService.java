package com.student360.service;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Evidence-based skill proficiency (0-100), calculated from the resume text and achievement proof.
 *
 *   Skill is on the resume or in an achievement                     30  (base)
 *   Used in a Projects / Experience / Internship section           +20
 *   Mentioned next to an action word (built, developed, deployed…) +10
 *   Mentioned more than once                                        +5 per extra mention, up to +15
 *   Backed by an achievement with proof (certificate or profile
 *   link) that names the skill                                     +20
 *   Mentioned in an internship or job section                       +5
 *                                                          maximum 100
 *
 * A skill that is only listed scores 30; a skill used in a project and backed by proof scores 70+.
 * A skill that comes only from an achievement with proof (e.g. "5 stars in Problem Solving on HackerRank") scores 50.
 */
@Service
public class ProficiencyService {

    static final int BASE = 30;
    static final int APPLIED = 20;
    static final int ACTION = 10;
    static final int PER_EXTRA_MENTION = 5;
    static final int MENTIONS_CAP = 15;
    static final int PROOF = 20;
    static final int WORK = 5;

    /** Section headings and the kind of section they start. */
    private static final String HEADINGS =
            "personal projects|academic projects|projects?|work experience|professional experience|experience"
                    + "|internships?|work history|employment|technical skills|key skills|skills|education"
                    + "|certifications?|certificates|achievements|awards|summary|profile|objective|hobbies|interests";
    private static final Pattern HEADING_WITH_COLON =
            Pattern.compile("(?i)\\b(" + HEADINGS + ")\\s*:");
    private static final Pattern HEADING_LINE =
            Pattern.compile("(?im)^\\s*(" + HEADINGS + ")\\s*$");
    private static final Pattern ACTION_WORDS = Pattern.compile(
            "(?i)\\b(built|build|developed|develop|designed|implemented|deployed|created|trained|analy[sz]ed"
                    + "|automated|optimi[sz]ed|led|engineered|integrated|programmed|wrote|model+ed|launched)\\b");
    private static final Pattern SENTENCE_BREAK = Pattern.compile("[.!?;\\n•▪●|]");

    /** The evidence found for one skill, and its score. */
    public record Evidence(int score, int mentions, boolean usedInProjectOrWork, boolean actionWord,
                           boolean proof, boolean workSection) {
    }

    private enum SectionKind { OTHER, PROJECT, WORK }

    private record Section(int start, int end, SectionKind kind) {
    }

    private final SkillDictionary dictionary;

    public ProficiencyService(SkillDictionary dictionary) {
        this.dictionary = dictionary;
    }

    /**
     * @param resumeText the student's resume ("" if none is stored)
     * @param proofTexts title/organisation/detail of each achievement that has a certificate or a profile link
     */
    public Evidence score(String skill, String resumeText, List<String> proofTexts) {
        String text = resumeText == null ? "" : resumeText;
        String lower = text.toLowerCase(Locale.ROOT);
        List<String> terms = dictionary.termsFor(skill);

        List<Integer> positions = new ArrayList<>();
        for (String term : terms) {
            positions.addAll(SkillDictionary.positionsOf(lower, term));
        }
        int mentions = Math.max(1, positions.size()); // it was found on the resume or in an achievement

        List<Section> sections = sections(text);
        boolean applied = false;
        boolean work = false;
        boolean action = false;
        for (int pos : positions) {
            SectionKind kind = kindAt(sections, pos);
            if (kind != SectionKind.OTHER) applied = true;
            if (kind == SectionKind.WORK) work = true;
            if (ACTION_WORDS.matcher(sentenceAround(text, pos)).find()) action = true;
        }

        boolean proof = false;
        for (String proofText : proofTexts) {
            String proofLower = proofText.toLowerCase(Locale.ROOT);
            if (terms.stream().anyMatch(term -> SkillDictionary.containsWord(proofLower, term))) {
                proof = true;
                break;
            }
        }

        int score = BASE
                + (applied ? APPLIED : 0)
                + (action ? ACTION : 0)
                + Math.min(MENTIONS_CAP, PER_EXTRA_MENTION * (mentions - 1))
                + (proof ? PROOF : 0)
                + (work ? WORK : 0);
        return new Evidence(Math.min(100, score), mentions, applied, action, proof, work);
    }



    private static List<Section> sections(String text) {
        List<int[]> headings = new ArrayList<>(); // [position, kind ordinal]
        for (Pattern pattern : List.of(HEADING_WITH_COLON, HEADING_LINE)) {
            Matcher m = pattern.matcher(text);
            while (m.find()) {
                headings.add(new int[]{m.start(), kindOf(m.group(1)).ordinal()});
            }
        }
        headings.sort((a, b) -> Integer.compare(a[0], b[0]));
        List<Section> sections = new ArrayList<>();
        for (int i = 0; i < headings.size(); i++) {
            int end = i + 1 < headings.size() ? headings.get(i + 1)[0] : text.length();
            sections.add(new Section(headings.get(i)[0], end, SectionKind.values()[headings.get(i)[1]]));
        }
        return sections;
    }

    private static SectionKind kindOf(String heading) {
        String h = heading.toLowerCase(Locale.ROOT);
        if (h.contains("project")) return SectionKind.PROJECT;
        if (h.contains("experience") || h.contains("intern") || h.contains("work history") || h.contains("employment")) {
            return SectionKind.WORK;
        }
        return SectionKind.OTHER;
    }

    private static SectionKind kindAt(List<Section> sections, int pos) {
        for (Section s : sections) {
            if (pos >= s.start() && pos < s.end()) return s.kind();
        }
        return SectionKind.OTHER;
    }

    private static String sentenceAround(String text, int pos) {
        int start = 0;
        int end = text.length();
        Matcher m = SENTENCE_BREAK.matcher(text);
        while (m.find()) {
            if (m.start() < pos) start = m.end();
            else {
                end = m.start();
                break;
            }
        }
        return text.substring(start, end);
    }

}
