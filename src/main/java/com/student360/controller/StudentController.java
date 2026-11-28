package com.student360.controller;

import com.student360.dto.*;
import com.student360.service.StudentService;
import org.springframework.web.bind.annotation.*;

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
}
