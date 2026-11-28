package com.student360.repository;

import com.student360.entity.Meeting;
import com.student360.enums.MeetingStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MeetingRepository extends JpaRepository<Meeting, Long> {
    List<Meeting> findByStudent_Id(Long studentId);
    List<Meeting> findByFaculty_Id(Long facultyId);
    List<Meeting> findByStudent_IdAndStatus(Long studentId, MeetingStatus status);
    List<Meeting> findByFaculty_IdAndStatus(Long facultyId, MeetingStatus status);
}
