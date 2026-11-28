package com.student360.entity;

import com.student360.enums.Gender;
import com.student360.enums.StudentStatus;
import jakarta.persistence.*;

@Entity
@Table(name = "students")
public class Student {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "institution_id")
    private Institution institution;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "goal_id", nullable = false)
    private CareerGoal goal;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mentor_id")
    private Faculty mentor;

    private Integer age;

    @Enumerated(EnumType.STRING)
    private Gender gender;

    private String course;

    @Column(name = "academic_year")
    private String year;

    @Column(name = "education_level")
    private String educationLevel;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private StudentStatus status;

    @Column(name = "status_note")
    private String statusNote;

    /** True once the student has uploaded a resume and their skill profile was built from it. */
    @Column(name = "resume_uploaded", nullable = false)
    private boolean resumeUploaded;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Institution getInstitution() { return institution; }
    public void setInstitution(Institution institution) { this.institution = institution; }
    public CareerGoal getGoal() { return goal; }
    public void setGoal(CareerGoal goal) { this.goal = goal; }
    public Faculty getMentor() { return mentor; }
    public void setMentor(Faculty mentor) { this.mentor = mentor; }
    public Integer getAge() { return age; }
    public void setAge(Integer age) { this.age = age; }
    public Gender getGender() { return gender; }
    public void setGender(Gender gender) { this.gender = gender; }
    public String getCourse() { return course; }
    public void setCourse(String course) { this.course = course; }
    public String getYear() { return year; }
    public void setYear(String year) { this.year = year; }
    public String getEducationLevel() { return educationLevel; }
    public void setEducationLevel(String educationLevel) { this.educationLevel = educationLevel; }
    public StudentStatus getStatus() { return status; }
    public void setStatus(StudentStatus status) { this.status = status; }
    public String getStatusNote() { return statusNote; }
    public void setStatusNote(String statusNote) { this.statusNote = statusNote; }
    public boolean isResumeUploaded() { return resumeUploaded; }
    public void setResumeUploaded(boolean resumeUploaded) { this.resumeUploaded = resumeUploaded; }
}
