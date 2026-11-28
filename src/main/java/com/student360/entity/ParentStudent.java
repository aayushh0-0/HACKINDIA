package com.student360.entity;

import com.student360.entity.id.ParentStudentId;
import jakarta.persistence.*;

@Entity
@Table(name = "parent_students")
public class ParentStudent {

    @EmbeddedId
    private ParentStudentId id = new ParentStudentId();

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("parentId")
    @JoinColumn(name = "parent_id")
    private Parent parent;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("studentId")
    @JoinColumn(name = "student_id")
    private Student student;

    private String relation;

    public ParentStudentId getId() { return id; }
    public void setId(ParentStudentId id) { this.id = id; }
    public Parent getParent() { return parent; }
    public void setParent(Parent parent) { this.parent = parent; }
    public Student getStudent() { return student; }
    public void setStudent(Student student) { this.student = student; }
    public String getRelation() { return relation; }
    public void setRelation(String relation) { this.relation = relation; }
}
