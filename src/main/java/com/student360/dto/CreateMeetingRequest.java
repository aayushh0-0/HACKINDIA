package com.student360.dto;

import com.student360.enums.MeetingMode;

public class CreateMeetingRequest {
    private Long studentId;
    private String title;
    private String date;
    private String time;
    private int duration;
    private MeetingMode mode;
    private String notes;

    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }
    public String getTime() { return time; }
    public void setTime(String time) { this.time = time; }
    public int getDuration() { return duration; }
    public void setDuration(int duration) { this.duration = duration; }
    public MeetingMode getMode() { return mode; }
    public void setMode(MeetingMode mode) { this.mode = mode; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
