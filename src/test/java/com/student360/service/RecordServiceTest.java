package com.student360.service;

import com.student360.entity.User;
import com.student360.entity.Student;
import com.student360.entity.record.CocurricularActivity;
import com.student360.enums.Role;
import com.student360.exception.BadRequestException;
import com.student360.exception.ForbiddenException;
import com.student360.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class RecordServiceTest {

    private AcademicSubmissionRepository academic;
    private CocurricularActivityRepository cocurricular;
    private CocurricularProofStore proofStore;
    private NotificationRepository notifications;
    private RecruitmentOfferRepository recruitments;
    private ResumeAnalysisRepository resumes;
    private StudentRepository students;
    private ParentStudentRepository parentStudents;
    private CurrentUserService currentUserService;
    private RecordService recordService;

    @BeforeEach
    void setUp() {
        academic = mock(AcademicSubmissionRepository.class);
        cocurricular = mock(CocurricularActivityRepository.class);
        proofStore = mock(CocurricularProofStore.class);
        notifications = mock(NotificationRepository.class);
        recruitments = mock(RecruitmentOfferRepository.class);
        resumes = mock(ResumeAnalysisRepository.class);
        students = mock(StudentRepository.class);
        parentStudents = mock(ParentStudentRepository.class);
        currentUserService = mock(CurrentUserService.class);
        recordService = new RecordService(
                academic, cocurricular, proofStore, notifications, recruitments, resumes,
                students, parentStudents, currentUserService
        );
    }

    @Test
    void savesValidProofWithItsActivity() {
        User faculty = new User();
        faculty.setId(50L);
        faculty.setRole(Role.FACULTY);
        when(currentUserService.getCurrentUser()).thenReturn(faculty);
        when(students.existsById(1L)).thenReturn(true);
        when(cocurricular.findById("co-test")).thenReturn(Optional.empty());
        when(cocurricular.save(any(CocurricularActivity.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        byte[] fileBytes = "%PDF-test".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile file = new MockMultipartFile("file", "proof.pdf", "application/pdf", fileBytes);

        CocurricularActivity saved = (CocurricularActivity) recordService.saveCocurricularWithProof(
                "co-test", 1L, "PENDING_REVIEW", "{\"id\":\"co-test\"}", file
        );

        assertEquals("co-test", saved.getId());
        assertEquals(1L, saved.getStudentId());
        verify(proofStore).save("co-test", "proof.pdf", "application/pdf", fileBytes);
    }

    @Test
    void rejectsSubmissionWithoutProof() {
        assertThrows(BadRequestException.class, () -> recordService.saveCocurricularWithProof(
                "co-test", 1L, "PENDING_REVIEW", "{\"id\":\"co-test\"}", null
        ));
        verifyNoInteractions(proofStore);
    }

    @Test
    void preventsStudentFromViewingAnotherStudentsProof() {
        User studentUser = new User();
        studentUser.setId(10L);
        studentUser.setRole(Role.STUDENT);
        when(currentUserService.getCurrentUser()).thenReturn(studentUser);
        Student ownStudent = new Student();
        ownStudent.setId(2L);
        when(students.findByUser_Id(10L)).thenReturn(Optional.of(ownStudent));
        CocurricularActivity foreignActivity = new CocurricularActivity();
        foreignActivity.setStudentId(3L);
        when(cocurricular.findById("co-foreign")).thenReturn(Optional.of(foreignActivity));

        assertThrows(ForbiddenException.class, () -> recordService.getCocurricularProof("co-foreign"));
        verifyNoInteractions(proofStore);
    }
}
