package com.student360.service;

import com.student360.entity.User;
import com.student360.entity.Student;
import com.student360.enums.Role;
import com.student360.repository.StudentRepository;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.when;

@SpringBootTest
class CocurricularSubmissionPersistenceTest {

    @Autowired
    private RecordService recordService;

    @Autowired
    private StudentRepository studentRepository;

    @MockitoBean
    private CurrentUserService currentUserService;

    @Test
    @Transactional
    void persistsNewActivityBeforeItsProofRow() {
        Student student = studentRepository.findAll().stream().findFirst().orElse(null);
        Assumptions.assumeTrue(student != null, "requires at least one existing student");

        User faculty = new User();
        faculty.setId(1L);
        faculty.setRole(Role.FACULTY);
        when(currentUserService.getCurrentUser()).thenReturn(faculty);

        String id = "co-test-" + UUID.randomUUID();
        String payload = "{\"id\":\"" + id + "\",\"studentId\":" + student.getId() + "}";
        MockMultipartFile file = new MockMultipartFile(
                "file", "proof.pdf", "application/pdf", "%PDF-test".getBytes(StandardCharsets.UTF_8)
        );

        assertNotNull(recordService.saveCocurricularWithProof(
                id, student.getId(), "PENDING_REVIEW", payload, file
        ));
    }
}
