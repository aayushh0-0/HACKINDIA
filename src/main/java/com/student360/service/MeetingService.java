package com.student360.service;

import com.student360.dto.CreateMeetingRequest;
import com.student360.dto.CreateCalendarEventRequest;
import com.student360.dto.MeetLinkRequest;
import com.student360.dto.MeetingDto;
import com.student360.dto.UpdateMeetingStatusRequest;
import com.student360.entity.Faculty;
import com.student360.entity.Meeting;
import com.student360.entity.Parent;
import com.student360.entity.Student;
import com.student360.entity.User;
import com.student360.entity.record.Notification;
import com.student360.enums.MeetingStatus;
import com.student360.enums.Role;
import com.student360.exception.BadRequestException;
import com.student360.exception.ForbiddenException;
import com.student360.exception.ResourceNotFoundException;
import com.student360.repository.MeetingRepository;
import com.student360.repository.NotificationRepository;
import com.student360.repository.ParentStudentRepository;
import com.student360.repository.StudentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Mentorship meetings. A mentor (faculty) schedules a meeting with a student; the student gets a
 * notification on their dashboard straight away. For online meetings the backend creates a
 * Google Calendar event with a Google Meet link and saves the link here, so both sides join through
 * Google Meet (there is no meeting system of our own).
 */
@Service
public class MeetingService {

    /** Only real Google Meet links are accepted, e.g. https://meet.google.com/abc-defg-hij */
    private static final Pattern MEET_LINK = Pattern.compile("^https://meet\\.google\\.com/[a-z0-9-]{3,64}(\\?[\\w=&%.-]*)?$");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEE d MMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH);

    private final MeetingRepository meetingRepository;
    private final StudentRepository studentRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final CurrentUserService currentUserService;
    private final NotificationRepository notificationRepository;

    public MeetingService(
            MeetingRepository meetingRepository,
            StudentRepository studentRepository,
            ParentStudentRepository parentStudentRepository,
            CurrentUserService currentUserService,
            NotificationRepository notificationRepository
    ) {
        this.notificationRepository = notificationRepository;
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
        meeting = meetingRepository.save(meeting);

        notifyStudent(meeting, "meeting-" + meeting.getId(), "New mentorship session scheduled",
                faculty.getUser().getName() + " scheduled \"" + meeting.getTitle() + "\" on " + when(meeting)
                        + " (" + meeting.getMode().getValue() + ")."
                        + (meeting.getMode() == com.student360.enums.MeetingMode.ONLINE
                        ? " Join through Google Meet from your Meetings page." : ""));
        return toDto(meeting);
    }

    /** Saves the Google Meet link created for the meeting's Google Calendar event. */
    @Transactional
    public MeetingDto attachMeetLink(Long meetingId, MeetLinkRequest request) {
        Meeting meeting = ownMeeting(meetingId);
        String link = request == null || request.meetLink() == null ? "" : request.meetLink().trim();
        if (!MEET_LINK.matcher(link).matches()) {
            throw new BadRequestException("Please provide a Google Meet link (https://meet.google.com/...)");
        }
        meeting.setMeetLink(link);
        String eventId = request.calendarEventId();
        meeting.setCalendarEventId(eventId == null || eventId.isBlank() ? null
                : eventId.trim().substring(0, Math.min(255, eventId.trim().length())));
        return toDto(meetingRepository.save(meeting));
    }

    public CreateCalendarEventRequest calendarEventDetails(Long meetingId, String timeZone) {
        Meeting meeting = ownMeeting(meetingId);
        return new CreateCalendarEventRequest(
                meeting.getTitle(),
                meeting.getMeetingDate().toString(),
                meeting.getMeetingTime().toString().substring(0, 5),
                meeting.getDurationMin(),
                meeting.getNotes(),
                meeting.getStudent().getUser().getEmail(),
                timeZone
        );
    }

    private Meeting ownMeeting(Long meetingId) {
        Faculty faculty = currentUserService.getCurrentFaculty();
        Meeting meeting = meetingRepository.findById(meetingId)
                .orElseThrow(() -> new ResourceNotFoundException("Meeting not found"));
        if (!meeting.getFaculty().getId().equals(faculty.getId())) {
            throw new ForbiddenException("Cannot update this meeting");
        }
        return meeting;
    }

    private static String when(Meeting meeting) {
        return meeting.getMeetingDate().format(DAY) + " at " + meeting.getMeetingTime().format(TIME);
    }

    /** Adds a notification to the student's dashboard (same JSON shape the browser uses). */
    private void notifyStudent(Meeting meeting, String id, String title, String body) {
        Notification n = new Notification();
        n.setId(id);
        n.setStudentId(meeting.getStudent().getId());
        n.setPayload("{\"id\":" + json(id)
                + ",\"studentId\":\"" + meeting.getStudent().getId() + "\""
                + ",\"type\":\"meeting\""
                + ",\"meetingId\":\"" + meeting.getId() + "\""
                + ",\"title\":" + json(title)
                + ",\"body\":" + json(body)
                + ",\"link\":\"meetings.html\""
                + ",\"createdAt\":\"" + Instant.now() + "\""
                + ",\"read\":false}");
        notificationRepository.save(n);
    }

    private static String json(String s) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> {
                    if (c < 0x20) out.append(String.format("\\u%04x", (int) c));
                    else out.append(c);
                }
            }
        }
        return out.append('"').toString();
    }

    @Transactional
    public MeetingDto updateStatus(Long meetingId, UpdateMeetingStatusRequest request) {
        Meeting meeting = ownMeeting(meetingId);
        MeetingStatus previous = meeting.getStatus();
        meeting.setStatus(request.getStatus());
        meeting = meetingRepository.save(meeting);
        if (previous == MeetingStatus.SCHEDULED && meeting.getStatus() == MeetingStatus.CANCELLED) {
            notifyStudent(meeting, "meeting-" + meeting.getId() + "-cancelled", "Mentorship session cancelled",
                    "\"" + meeting.getTitle() + "\" on " + when(meeting) + " was cancelled by "
                            + meeting.getFaculty().getUser().getName() + ".");
        }
        return toDto(meeting);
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
        dto.setMeetLink(meeting.getMeetLink());
        dto.setStudentEmail(meeting.getStudent().getUser().getEmail());
        return dto;
    }
}
