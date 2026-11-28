package com.student360.dto;

import java.util.List;

/**
 * Skills extracted from the student's resume (extraction runs in the browser), plus the resume text,
 * which the server uses to calculate each skill's proficiency from evidence.
 */
public record ResumeSkillsRequest(String fileName, List<String> skills, String text) {
}
