package com.student360.controller;

import com.student360.dto.LinkChildRequest;
import com.student360.dto.StudentSummaryDto;
import com.student360.enums.Role;
import com.student360.service.CurrentUserService;
import com.student360.service.ParentService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/parents/me/children")
public class ParentController {

    private final ParentService parentService;
    private final CurrentUserService currentUserService;

    public ParentController(ParentService parentService, CurrentUserService currentUserService) {
        this.parentService = parentService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public List<StudentSummaryDto> listChildren() {
        currentUserService.requireRole(Role.PARENT);
        return parentService.listChildren();
    }

    @PostMapping
    public List<StudentSummaryDto> linkChild(@RequestBody LinkChildRequest request) {
        currentUserService.requireRole(Role.PARENT);
        return parentService.linkChildByEmail(request.getEmail());
    }

    @DeleteMapping("/{studentId}")
    public List<StudentSummaryDto> unlinkChild(@PathVariable Long studentId) {
        currentUserService.requireRole(Role.PARENT);
        return parentService.unlinkChild(studentId);
    }
}
