package com.student360.service;

import com.student360.dto.RoadmapRowDto;
import com.student360.entity.AcademicScore;
import com.student360.entity.Student;
import com.student360.enums.StudentStatus;
import com.student360.repository.AcademicScoreRepository;
import com.student360.repository.StudentRepository;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * At-risk detection.
 *
 * Every student gets a status from two signals:
 *   1. Skill Index (Goal-Fit): how close their skills are to their career goal's benchmark.
 *   2. Academic average: mean of their subject scores.
 *
 *   AT_RISK          skill index below 45  OR  academic average below 55
 *   NEEDS_ATTENTION  skill index below 70  OR  academic average below 70
 *   ON_TRACK         everything else
 *
 * The root-cause note shown to faculty is generated from the same data:
 * the biggest skill gaps from the roadmap and the weakest subject.
 *
 * Statuses are recalculated for everyone when the app starts, and for one
 * student whenever their skills change.
 */
@Service
public class StudentStatusService {

    static final int SKILL_AT_RISK = 45;
    static final int SKILL_ON_TRACK = 70;
    static final int ACADEMIC_AT_RISK = 55;
    static final int ACADEMIC_ON_TRACK = 70;

    private final StudentRepository studentRepository;
    private final AcademicScoreRepository academicScoreRepository;
    private final SkillComputationService skillComputationService;

    public StudentStatusService(
            StudentRepository studentRepository,
            AcademicScoreRepository academicScoreRepository,
            SkillComputationService skillComputationService
    ) {
        this.studentRepository = studentRepository;
        this.academicScoreRepository = academicScoreRepository;
        this.skillComputationService = skillComputationService;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void recalculateAll() {
        studentRepository.findAll().forEach(this::recalculate);
    }

    static final String NO_RESUME_NOTE =
            "Resume not uploaded yet, so the skill profile hasn't been built. Upload a resume to get a skill index.";

    @Transactional
    public void recalculate(Student student) {
        // No resume means no skill profile yet: always at risk until the student uploads one.
        if (!student.isResumeUploaded()) {
            student.setStatus(StudentStatus.AT_RISK);
            student.setStatusNote(NO_RESUME_NOTE);
            studentRepository.save(student);
            return;
        }
        int skillIndex = skillComputationService.goalFitIndex(student);
        List<AcademicScore> scores = academicScoreRepository.findByStudent_Id(student.getId());
        Integer academicAverage = scores.isEmpty()
                ? null
                : (int) Math.round(scores.stream().mapToInt(AcademicScore::getScore).average().orElse(0));

        StudentStatus status = classify(skillIndex, academicAverage);
        student.setStatus(status);
        student.setStatusNote(buildNote(student, status, skillIndex, academicAverage, scores));
        studentRepository.save(student);
    }

    /** The detection rule. A missing academic average only uses the skill index. */
    static StudentStatus classify(int skillIndex, Integer academicAverage) {
        if (skillIndex < SKILL_AT_RISK || (academicAverage != null && academicAverage < ACADEMIC_AT_RISK)) {
            return StudentStatus.AT_RISK;
        }
        if (skillIndex < SKILL_ON_TRACK || (academicAverage != null && academicAverage < ACADEMIC_ON_TRACK)) {
            return StudentStatus.NEEDS_ATTENTION;
        }
        return StudentStatus.ON_TRACK;
    }

    private String buildNote(
            Student student,
            StudentStatus status,
            int skillIndex,
            Integer academicAverage,
            List<AcademicScore> scores
    ) {
        String goal = student.getGoal().getName();
        List<RoadmapRowDto> gaps = skillComputationService.buildRoadmap(student).getRows().stream()
                .filter(row -> row.getGap() > 0)
                .toList();
        Optional<AcademicScore> weakest = scores.stream().min(Comparator.comparingInt(AcademicScore::getScore));

        StringBuilder note = new StringBuilder();
        note.append("Skill index ").append(skillIndex).append("% for ").append(goal)
                .append(" (").append(skillComputationService.bandLabel(skillIndex)).append(")");
        if (academicAverage != null) {
            note.append(", academic average ").append(academicAverage).append("%");
        }
        note.append(". ");

        if (status == StudentStatus.ON_TRACK) {
            note.append("On track.");
            if (!gaps.isEmpty()) {
                note.append(" Next skill to strengthen: ").append(gaps.get(0).getSkill()).append(".");
            }
            return note.toString();
        }

        if (gaps.isEmpty() && scores.isEmpty()) {
            note.append("No skills or scores added yet.");
            return note.toString();
        }
        if (!gaps.isEmpty()) {
            note.append("Biggest skill gaps: ");
            for (int i = 0; i < Math.min(2, gaps.size()); i++) {
                RoadmapRowDto row = gaps.get(i);
                if (i > 0) note.append(", ");
                note.append(row.getSkill()).append(" (").append(row.getCurrent())
                        .append(" vs ").append(row.getPeerPct()).append(" benchmark)");
            }
            note.append(". ");
        }
        if (weakest.isPresent() && weakest.get().getScore() < ACADEMIC_ON_TRACK) {
            note.append("Weakest subject: ").append(weakest.get().getSubject())
                    .append(" at ").append(weakest.get().getScore()).append("%.");
        }
        return note.toString().trim();
    }
}
