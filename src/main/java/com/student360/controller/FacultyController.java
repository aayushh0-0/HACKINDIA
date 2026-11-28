package com.student360.controller;

import com.student360.dto.FacultyDto;
import com.student360.dto.UpdateFacultyRequest;
import com.student360.service.FacultyService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/faculty")
public class FacultyController {

    private final FacultyService facultyService;

    public FacultyController(FacultyService facultyService) {
        this.facultyService = facultyService;
    }

    @GetMapping
    public List<FacultyDto> listFaculty() {
        return facultyService.listFaculty();
    }

    @PatchMapping("/me")
    public FacultyDto updateOwnProfile(@RequestBody UpdateFacultyRequest request) {
        return facultyService.updateOwnProfile(request.getInstitution(), request.getDepartment());
    }
}
