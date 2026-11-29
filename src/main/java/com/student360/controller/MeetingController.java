package com.student360.controller;

import com.student360.dto.CreateMeetingRequest;
import com.student360.dto.MeetLinkRequest;
import com.student360.dto.MeetingDto;
import com.student360.dto.UpdateMeetingStatusRequest;
import com.student360.service.MeetingService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/meetings")
public class MeetingController {

    private final MeetingService meetingService;

    public MeetingController(MeetingService meetingService) {
        this.meetingService = meetingService;
    }

    @GetMapping
    public List<MeetingDto> listMeetings(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long studentId
    ) {
        return meetingService.listMeetings(status, studentId);
    }

    @PostMapping
    public MeetingDto createMeeting(@RequestBody CreateMeetingRequest request) {
        return meetingService.createMeeting(request);
    }

    @PatchMapping("/{id}/meet-link")
    public MeetingDto attachMeetLink(@PathVariable Long id, @RequestBody MeetLinkRequest request) {
        return meetingService.attachMeetLink(id, request);
    }

    @PatchMapping("/{id}/status")
    public MeetingDto updateStatus(@PathVariable Long id, @RequestBody UpdateMeetingStatusRequest request) {
        return meetingService.updateStatus(id, request);
    }
}
