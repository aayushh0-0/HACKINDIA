package com.student360.service;

import com.student360.dto.StudentSummaryDto;
import com.student360.entity.Parent;
import com.student360.entity.ParentStudent;
import com.student360.entity.Student;
import com.student360.entity.id.ParentStudentId;
import com.student360.enums.Role;
import com.student360.exception.BadRequestException;
import com.student360.exception.ResourceNotFoundException;
import com.student360.repository.ParentStudentRepository;
import com.student360.repository.StudentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ParentService {

    private final CurrentUserService currentUserService;
    private final StudentRepository studentRepository;
    private final ParentStudentRepository parentStudentRepository;
    private final StudentService studentService;

    public ParentService(
            CurrentUserService currentUserService,
            StudentRepository studentRepository,
            ParentStudentRepository parentStudentRepository,
            StudentService studentService
    ) {
        this.currentUserService = currentUserService;
        this.studentRepository = studentRepository;
        this.parentStudentRepository = parentStudentRepository;
        this.studentService = studentService;
    }

    public List<StudentSummaryDto> listChildren() {
        return studentService.listStudentsForCurrentUser();
    }

    @Transactional
    public List<StudentSummaryDto> linkChildByEmail(String email) {
        if (email == null || email.isBlank()) {
            throw new BadRequestException("Student email is required");
        }

        Parent parent = currentUserService.getCurrentParent();
        Student student = studentRepository.findByUser_EmailIgnoreCase(email.trim())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No student account found for that email. The student must register first."
                ));

        if (student.getUser().getRole() != Role.STUDENT) {
            throw new BadRequestException("That account is not a student");
        }

        ParentStudentId linkId = new ParentStudentId(parent.getId(), student.getId());
        if (parentStudentRepository.existsById(linkId)) {
            throw new BadRequestException("This student is already linked to your account");
        }

        ParentStudent link = new ParentStudent();
        link.setId(linkId);
        link.setParent(parent);
        link.setStudent(student);
        link.setRelation("parent");
        parentStudentRepository.save(link);

        return listChildren();
    }

    @Transactional
    public List<StudentSummaryDto> unlinkChild(Long studentId) {
        Parent parent = currentUserService.getCurrentParent();
        ParentStudentId linkId = new ParentStudentId(parent.getId(), studentId);
        if (!parentStudentRepository.existsById(linkId)) {
            throw new ResourceNotFoundException("That student is not linked to your account");
        }
        parentStudentRepository.deleteById(linkId);
        return listChildren();
    }
}
