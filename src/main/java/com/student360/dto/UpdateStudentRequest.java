package com.student360.dto;

import com.student360.enums.CollegeTier;
import com.student360.enums.Gender;
import com.student360.enums.StudentStatus;

public class UpdateStudentRequest {
    private String name;
    private String phone;
    private Integer age;
    private Gender gender;
    private String course;
    private String year;
    private String educationLevel;
    private String institution;
    private CollegeTier tier;
    private String goalId;
    private StudentStatus status;
    private String statusNote;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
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
    public String getInstitution() { return institution; }
    public void setInstitution(String institution) { this.institution = institution; }
    public CollegeTier getTier() { return tier; }
    public void setTier(CollegeTier tier) { this.tier = tier; }
    public String getGoalId() { return goalId; }
    public void setGoalId(String goalId) { this.goalId = goalId; }
    public StudentStatus getStatus() { return status; }
    public void setStatus(StudentStatus status) { this.status = status; }
    public String getStatusNote() { return statusNote; }
    public void setStatusNote(String statusNote) { this.statusNote = statusNote; }
}
