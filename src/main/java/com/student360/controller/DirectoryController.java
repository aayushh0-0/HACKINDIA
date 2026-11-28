package com.student360.controller;

import com.student360.repository.StudentRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Public list of student names, used only by the parent sign-up form
 * ("which student is your child?"). It returns no marks, skills or contact details.
 */
@RestController
public class DirectoryController {

    private final StudentRepository studentRepository;

    public DirectoryController(StudentRepository studentRepository) {
        this.studentRepository = studentRepository;
    }

    @GetMapping("/api/students/directory")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> directory() {
        return studentRepository.findAll().stream()
                .map(s -> Map.<String, Object>of(
                        "id", s.getId(),
                        "name", s.getUser().getName(),
                        "goalId", s.getGoal().getSlug()))
                .toList();
    }
}
