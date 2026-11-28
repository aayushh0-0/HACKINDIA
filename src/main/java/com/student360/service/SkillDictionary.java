package com.student360.service;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The skill dictionary shared with the browser: static/data/skills.json (known skills)
 * and static/data/skill_aliases.json (other ways of writing them, e.g. "ml" → Machine Learning,
 * "leetcode" → Problem Solving). Used to find skills in achievement text and resume text.
 */
@Component
public class SkillDictionary {

    /** lower-case skill name → name as written in the dictionary */
    private final Map<String, String> skillsByLower = new HashMap<>();
    /** lower-case alias → canonical skill name */
    private final Map<String, String> aliases = new HashMap<>();
    /** lower-case canonical skill → all lower-case ways of writing it */
    private final Map<String, List<String>> termsBySkill = new HashMap<>();

    public SkillDictionary() {
        String skillsJson = read("static/data/skills.json");
        // array items are quoted strings followed by "," or "]" (category names are followed by ":")
        Matcher items = Pattern.compile("\"([^\"]+)\"\\s*(?=[,\\]])").matcher(skillsJson);
        while (items.find()) {
            skillsByLower.put(items.group(1).toLowerCase(Locale.ROOT), items.group(1));
        }
        Matcher entries = Pattern.compile("\"([^\"]+)\"\\s*:\\s*\"([^\"]+)\"").matcher(read("static/data/skill_aliases.json"));
        while (entries.find()) {
            String alias = entries.group(1).toLowerCase(Locale.ROOT);
            String canonical = entries.group(2);
            aliases.put(alias, canonical);
            termsBySkill.computeIfAbsent(canonical.toLowerCase(Locale.ROOT), k -> new ArrayList<>()).add(alias);
        }
    }

    /** Every way of writing this skill (lower case), including its own name. */
    public List<String> termsFor(String skill) {
        String key = skill.toLowerCase(Locale.ROOT);
        List<String> terms = new ArrayList<>(termsBySkill.getOrDefault(key, List.of()));
        if (!terms.contains(key)) terms.add(key);
        return terms;
    }

    /**
     * Skills mentioned in a piece of text, e.g. an achievement title
     * ("5 stars in Problem Solving on HackerRank" → Problem Solving).
     * Very short names (C, R, Go) must match their exact capitalisation to avoid false hits.
     */
    public List<String> extract(String text) {
        Set<String> found = new LinkedHashSet<>();
        if (text == null || text.isBlank()) return List.of();
        String lower = text.toLowerCase(Locale.ROOT);
        aliases.forEach((alias, canonical) -> {
            if (alias.length() > 2 && containsWord(lower, alias)) found.add(canonical);
        });
        skillsByLower.forEach((lowerName, name) -> {
            boolean hit = name.length() <= 2 ? containsWord(text, name) : containsWord(lower, lowerName);
            if (hit) found.add(name);
        });
        return new ArrayList<>(found);
    }

    /** Same whole-word rule as the browser extractor. */
    public static boolean containsWord(String haystack, String term) {
        return !positionsOf(haystack, term).isEmpty();
    }

    public static List<Integer> positionsOf(String haystack, String term) {
        List<Integer> found = new ArrayList<>();
        if (term.isEmpty()) return found;
        int from = 0;
        while (true) {
            int i = haystack.indexOf(term, from);
            if (i < 0) return found;
            boolean okBefore = i == 0 || !Character.isLetterOrDigit(haystack.charAt(i - 1));
            int after = i + term.length();
            boolean okAfter = after >= haystack.length() || !Character.isLetterOrDigit(haystack.charAt(after));
            if (okBefore && okAfter) found.add(i);
            from = i + 1;
        }
    }

    private static String read(String path) {
        try (InputStream in = new ClassPathResource(path).getInputStream()) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "{}";
        }
    }
}
