package com.student360.service;

import com.student360.entity.ParentStudent;
import com.student360.entity.User;
import com.student360.entity.record.*;
import com.student360.exception.BadRequestException;
import com.student360.exception.ForbiddenException;
import com.student360.exception.ResourceNotFoundException;
import com.student360.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.function.Supplier;

/**
 * CRUD for the Student360 record tables. Each "kind" in the URL maps to one table:
 *   academic       → academic_submissions
 *   cocurricular   → cocurricular_activities
 *   notifications  → notifications
 *   recruitments   → recruitment_offers
 *   resume         → resume_analyses
 */
@Service
public class RecordService {

    private record Kind(PortfolioRecordRepository<? extends PortfolioRecord> repo,
                        Supplier<? extends PortfolioRecord> factory) {}

    private final Map<String, Kind> kinds;
    private final StudentRepository studentRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final CurrentUserService currentUserService;
    private final CocurricularActivityRepository cocurricularRepository;
    private final CocurricularProofStore cocurricularProofStore;

    public RecordService(
            AcademicSubmissionRepository academic,
            CocurricularActivityRepository cocurricular,
            CocurricularProofStore cocurricularProofStore,
            NotificationRepository notifications,
            RecruitmentOfferRepository recruitments,
            ResumeAnalysisRepository resume,
            StudentRepository studentRepository,
            ParentStudentRepository parentStudentRepository,
            CurrentUserService currentUserService
    ) {
        this.studentRepository = studentRepository;
        this.parentStudentRepository = parentStudentRepository;
        this.currentUserService = currentUserService;
        this.cocurricularRepository = cocurricular;
        this.cocurricularProofStore = cocurricularProofStore;
        this.kinds = Map.of(
                "academic", new Kind(academic, AcademicSubmission::new),
                "cocurricular", new Kind(cocurricular, CocurricularActivity::new),
                "notifications", new Kind(notifications, Notification::new),
                "recruitments", new Kind(recruitments, RecruitmentOffer::new),
                "resume", new Kind(resume, ResumeAnalysis::new)
        );
    }

    private Kind kind(String name) {
        Kind k = kinds.get(name);
        if (k == null) throw new ResourceNotFoundException("Unknown record type: " + name);
        return k;
    }

    @Transactional(readOnly = true)
    public List<? extends PortfolioRecord> list(String kindName, Long studentId) {
        Kind k = kind(kindName);
        List<? extends PortfolioRecord> all = studentId == null
                ? k.repo().findAllByOrderByCreatedAtAsc()
                : k.repo().findByStudentIdOrderByCreatedAtAsc(studentId);
        Set<Long> allowed = visibleStudentIds();
        if (allowed == null) return all;
        return all.stream().filter(r -> allowed.contains(r.getStudentId())).toList();
    }

    /**
     * Which students' records the current user may see or write.
     * null = everyone (faculty, recruiter, administration).
     */
    private Set<Long> visibleStudentIds() {
        User user = currentUserService.getCurrentUser();
        return switch (user.getRole()) {
            case STUDENT -> studentRepository.findByUser_Id(user.getId())
                    .map(s -> Set.of(s.getId())).orElse(Set.of());
            case PARENT -> parentStudentRepository.findByParent_Id(currentUserService.getCurrentParent().getId())
                    .stream().map(ParentStudent::getStudent).map(s -> s.getId()).collect(Collectors.toSet());
            default -> null;
        };
    }

    /** Create or replace a record. The payload is the full record as JSON. */
    @Transactional
    @SuppressWarnings("unchecked")
    public PortfolioRecord save(String kindName, String id, Long studentId, String status, String payload) {
        if (id == null || id.isBlank() || id.length() > 64) throw new BadRequestException("Invalid record id");
        if (studentId == null || !studentRepository.existsById(studentId)) {
            throw new BadRequestException("Unknown student: " + studentId);
        }
        if (payload == null || payload.isBlank()) throw new BadRequestException("Empty record");
        Set<Long> allowed = visibleStudentIds();
        if (allowed != null && !allowed.contains(studentId)) {
            throw new ForbiddenException("You can only save records for your own profile");
        }

        Kind k = kind(kindName);
        PortfolioRecordRepository<PortfolioRecord> repo = (PortfolioRecordRepository<PortfolioRecord>) k.repo();
        PortfolioRecord record = repo.findById(id).orElseGet(() -> {
            PortfolioRecord created = k.factory().get();
            created.setId(id);
            return created;
        });
        record.setStudentId(studentId);
        record.setStatus(status == null || status.isBlank() ? null : status);
        record.setPayload(payload);
        return repo.save(record);
    }

    @Transactional
    public PortfolioRecord saveCocurricularWithProof(
            String id, Long studentId, String status, String payload, MultipartFile file
    ) {
        if (file == null || file.isEmpty()) throw new BadRequestException("A proof file is required");
        if (file.getSize() > 10L * 1024 * 1024) {
            throw new BadRequestException("Proof files must be 10 MB or smaller");
        }

        String contentType = file.getContentType();
        if (!isSupportedProofType(contentType)) {
            throw new BadRequestException("Proof must be a PDF, PNG, JPEG, or WEBP file");
        }

        String fileName = file.getOriginalFilename();
        if (fileName == null || fileName.isBlank()) fileName = "proof";
        if (fileName.length() > 255) throw new BadRequestException("Proof file name is too long");

        try {
            PortfolioRecord saved = save("cocurricular", id, studentId, status, payload);
            cocurricularRepository.flush();
            cocurricularProofStore.save(id, fileName, contentType, file.getBytes());
            return saved;
        } catch (IOException e) {
            throw new BadRequestException("Could not read the proof file");
        }
    }

    @Transactional(readOnly = true)
    public CocurricularProofStore.Proof getCocurricularProof(String id) {
        CocurricularActivity record = cocurricularRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Activity submission not found"));
        Set<Long> allowed = visibleStudentIds();
        if (allowed != null && !allowed.contains(record.getStudentId())) {
            throw new ForbiddenException("Not allowed to view this proof");
        }
        return cocurricularProofStore.find(id)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No proof file is stored for this activity yet. Ask the student to submit it again."
                ));
    }

    private boolean isSupportedProofType(String contentType) {
        return "application/pdf".equalsIgnoreCase(contentType)
                || "image/png".equalsIgnoreCase(contentType)
                || "image/jpeg".equalsIgnoreCase(contentType)
                || "image/webp".equalsIgnoreCase(contentType);
    }

    @Transactional
    public void delete(String kindName, String id) {
        Kind k = kind(kindName);
        k.repo().findById(id).ifPresent(record -> {
            Set<Long> allowed = visibleStudentIds();
            if (allowed != null && !allowed.contains(record.getStudentId())) {
                throw new ForbiddenException("Not allowed");
            }
            @SuppressWarnings("unchecked")
            PortfolioRecordRepository<PortfolioRecord> repo = (PortfolioRecordRepository<PortfolioRecord>) k.repo();
            repo.delete(record);
        });
    }
}
