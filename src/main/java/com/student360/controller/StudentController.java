package com.student360.controller;

import com.student360.dto.*;
import com.student360.enums.AchievementType;
import com.student360.repository.AchievementCertificateStore;
import com.student360.service.StudentService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;

import java.util.List;

@RestController
@RequestMapping("/api/students")
public class StudentController {

    private final StudentService studentService;

    public StudentController(StudentService studentService) {
        this.studentService = studentService;
    }

    @GetMapping
    public List<StudentSummaryDto> listStudents() {
        return studentService.listStudentsForCurrentUser();
    }

    @GetMapping("/{id}")
    public StudentDetailDto getStudent(@PathVariable Long id) {
        return studentService.getStudent(id);
    }

    @PatchMapping("/{id}")
    public StudentDetailDto updateStudent(@PathVariable Long id, @RequestBody UpdateStudentRequest request) {
        return studentService.updateStudent(id, request);
    }

    @PatchMapping("/{id}/mentor")
    public StudentDetailDto assignMentor(@PathVariable Long id, @RequestBody AssignMentorRequest request) {
        return studentService.assignMentor(id, request);
    }

    @PutMapping("/{id}/skills")
    public StudentDetailDto upsertSkill(@PathVariable Long id, @RequestBody AddSkillRequest request) {
        return studentService.upsertSkill(id, request);
    }

    @DeleteMapping("/{id}/skills/{skillName}")
    public StudentDetailDto removeSkill(@PathVariable Long id, @PathVariable String skillName) {
        return studentService.removeSkill(id, skillName);
    }

    @PostMapping("/{id}/achievements")
    public StudentDetailDto addAchievement(@PathVariable Long id, @RequestBody AchievementRequest request) {
        return studentService.addAchievement(id, request);
    }

    @DeleteMapping("/{id}/achievements/{achievementId}")
    public StudentDetailDto removeAchievement(@PathVariable Long id, @PathVariable Long achievementId) {
        return studentService.removeAchievement(id, achievementId);
    }

    @GetMapping("/{id}/roadmap")
    public RoadmapDto getRoadmap(@PathVariable Long id) {
        return studentService.getRoadmap(id);
    }

    @GetMapping("/{id}/inequality")
    public com.student360.dto.InequalityNudgeDto getInequalityNudge(@PathVariable Long id) {
        return studentService.getInequalityNudge(id);
    }

    /** Skills extracted from the student's resume build their profile. */
    @PostMapping("/{id}/resume")
    public StudentDetailDto applyResume(@PathVariable Long id, @RequestBody ResumeSkillsRequest request) {
        return studentService.applyResume(id, request);
    }

    /** New achievement with its proof: a certificate file and/or a profile link (multipart form). */
    @PostMapping(value = "/{id}/achievements/with-proof", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public StudentDetailDto addAchievementWithProof(
            @PathVariable Long id,
            @RequestParam String type,
            @RequestParam String title,
            @RequestParam(required = false) String org,
            @RequestParam(required = false) String detail,
            @RequestParam(required = false) String date,
            @RequestParam(required = false) String link,
            @RequestParam(value = "file", required = false) MultipartFile file
    ) {
        AchievementRequest request = new AchievementRequest();
        request.setType(AchievementType.fromValue(type));
        request.setTitle(title);
        request.setOrg(org);
        request.setDetail(detail);
        request.setDate(date);
        return studentService.addAchievementWithProof(id, request, file, link);
    }

    /** Attach or replace the certificate of an existing achievement. */
    @PostMapping(value = "/{id}/achievements/{achievementId}/certificate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public StudentDetailDto attachCertificate(
            @PathVariable Long id,
            @PathVariable Long achievementId,
            @RequestParam("file") MultipartFile file
    ) {
        return studentService.attachCertificate(id, achievementId, file);
    }

    /** The certificate file itself, shown inline in the browser. */
    @GetMapping("/{id}/achievements/{achievementId}/certificate")
    public ResponseEntity<byte[]> getCertificate(@PathVariable Long id, @PathVariable Long achievementId) {
        AchievementCertificateStore.Certificate certificate = studentService.getCertificate(id, achievementId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(certificate.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline()
                        .filename(certificate.fileName(), StandardCharsets.UTF_8).build().toString())
                .body(certificate.data());
    }
}
