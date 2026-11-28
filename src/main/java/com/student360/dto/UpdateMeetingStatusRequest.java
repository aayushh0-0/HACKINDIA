package com.student360.dto;

import com.student360.enums.MeetingStatus;

public class UpdateMeetingStatusRequest {
    private MeetingStatus status;

    public MeetingStatus getStatus() { return status; }
    public void setStatus(MeetingStatus status) { this.status = status; }
}
