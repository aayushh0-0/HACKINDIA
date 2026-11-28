package com.student360.service;

import com.student360.dto.CreateMeetingRequest;
import com.student360.dto.MeetingDto;
import com.student360.dto.UpdateMeetingStatusRequest;
import com.student360.entity.Faculty;
import com.student360.entity.Meeting;
import com.student360.entity.Parent;
import com.student360.entity.Student;
import com.student360.entity.User;
import com.student360.enums.MeetingStatus;
import com.student360.enums.Role;
import com.student360.exception.ForbiddenException;
import com.student360.exception.ResourceNotFoundException;
import com.student360.repository.MeetingRepository;
import com.student360.repository.ParentStudentRepository;
import com.student360.repository.StudentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class MeetingService {

    private final MeetingRepository meetingRepository;
    private final StudentRepository studentRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final CurrentUserService currentUserService;

    public MeetingService(
            MeetingRepository meetingRepository,
            StudentRepository studentRepository,
            ParentStudentRepository parentStudentRepository,
            CurrentUserService currentUserService
    ) {
        this.meetingRepository = meetingRepository;
        this.studentRepository = studentRepository;
        this.parentStudentRepository = parentStudentRepository;
        this.currentUserService = currentUserService;
    }

    public List<MeetingDto> listMeetings(String status, Long studentId) {
        User user = currentUserService.getCurrentUser();
        MeetingStatus meetingStatus = status != null && !status.isBlank()
                ? MeetingStatus.fromValue(status)
                : null;

        List<Meeting> meetings = switch (user.getRole()) {
            case STUDENT -> {
                Student student = currentUserService.getCurrentStudent();
                yield meetingStatus == null
                        ? meetingRepository.findByStudent_Id(student.getId())
                        : meetingRepository.findByStudent_IdAndStatus(student.getId(), meetingStatus);
            }
            case PARENT -> {
                Parent parent = currentUserService.getCurrentParent();
                List<Long> childIds = parentStudentRepository.findByParent_Id(parent.getId()).stream()
                        .map(link -> link.getStudent().getId())
                        .toList();
                List<Meeting> all = new ArrayList<>();
                for (Long childId : childIds) {
                    if (meetingStatus == null) {
                        all.addAll(meetingRepository.findByStudent_Id(childId));
                    } else {
                        all.addAll(meetingRepository.findByStudent_IdAndStatus(childId, meetingStatus));
                    }
                }
                yield all;
            }
            case FACULTY -> {
                Faculty faculty = currentUserService.getCurrentFaculty();
                if (studentId != null) {
                    yield meetingStatus == null
                            ? meetingRepository.findByStudent_Id(studentId).stream()
                            .filter(m -> m.getFaculty().getId().equals(faculty.getId()))
                            .toList()
                            : meetingRepository.findByStudent_IdAndStatus(studentId, meetingStatus).stream()
                            .filter(m -> m.getFaculty().getId().equals(faculty.getId()))
                            .toList();
                }
                yield meetingStatus == null
                        ? meetingRepository.findByFaculty_Id(faculty.getId())
                        : meetingRepository.findByFaculty_IdAndStatus(faculty.getId(), meetingStatus);
            }
            default -> throw new ForbiddenException("Access denied");
        };

        return meetings.stream().map(this::toDto).toList();
    }

    @Transactional
    public MeetingDto createMeeting(CreateMeetingRequest request) {
        Faculty faculty = currentUserService.getCurrentFaculty();
        Student student = studentRepository.findById(request.getStudentId())
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));

        Meeting meeting = new Meeting();
        meeting.setStudent(student);
        meeting.setFaculty(faculty);
        meeting.setTitle(request.getTitle());
        meeting.setMeetingDate(LocalDate.parse(request.getDate()));
        meeting.setMeetingTime(LocalTime.parse(request.getTime()));
        meeting.setDurationMin(request.getDuration() > 0 ? request.getDuration() : 30);
        meeting.setMode(request.getMode());
        meeting.setStatus(MeetingStatus.SCHEDULED);
        meeting.setNotes(request.getNotes());

        return toDto(meetingRepository.save(meeting));
    }

    @Transactional
    public MeetingDto updateStatus(Long meetingId, UpdateMeetingStatusRequest request) {
        Faculty faculty = currentUserService.getCurrentFaculty();
        Meeting meeting = meetingRepository.findById(meetingId)
                .orElseThrow(() -> new ResourceNotFoundException("Meeting not found"));

        if (!meeting.getFaculty().getId().equals(faculty.getId())) {
            throw new ForbiddenException("Cannot update this meeting");
        }

        meeting.setStatus(request.getStatus());
        return toDto(meetingRepository.save(meeting));
    }

    private MeetingDto toDto(Meeting meeting) {
        MeetingDto dto = new MeetingDto();
        dto.setId(meeting.getId());
        dto.setStudentId(meeting.getStudent().getId());
        dto.setStudentName(meeting.getStudent().getUser().getName());
        dto.setFacultyId(meeting.getFaculty().getId());
        dto.setFacultyName(meeting.getFaculty().getUser().getName());
        dto.setTitle(meeting.getTitle());
        dto.setDate(meeting.getMeetingDate().toString());
        dto.setTime(meeting.getMeetingTime().toString().substring(0, 5));
        dto.setDuration(meeting.getDurationMin());
        dto.setMode(meeting.getMode());
        dto.setStatus(meeting.getStatus());
        dto.setNotes(meeting.getNotes());
        return dto;
    }
}
