package com.student360.dto;

import com.student360.enums.Gender;
import com.student360.enums.StudentStatus;

import java.util.List;

public class StudentDetailDto extends StudentSummaryDto {
    private Integer age;
    private Gender gender;
    private String phone;
    private String course;
    private String educationLevel;
    private String statusNote;
    private Long mentorId;
    private String mentorName;
    private List<SkillProficiencyDto> skills;
    private List<SubjectScoreDto> subjects;
    private List<AchievementDto> achievements;
    private boolean resumeUploaded;

    public Integer getAge() { return age; }
    public void setAge(Integer age) { this.age = age; }
    public Gender getGender() { return gender; }
    public void setGender(Gender gender) { this.gender = gender; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getCourse() { return course; }
    public void setCourse(String course) { this.course = course; }
    public String getEducationLevel() { return educationLevel; }
    public void setEducationLevel(String educationLevel) { this.educationLevel = educationLevel; }
    public String getStatusNote() { return statusNote; }
    public void setStatusNote(String statusNote) { this.statusNote = statusNote; }
    public Long getMentorId() { return mentorId; }
    public void setMentorId(Long mentorId) { this.mentorId = mentorId; }
    public String getMentorName() { return mentorName; }
    public void setMentorName(String mentorName) { this.mentorName = mentorName; }
    public List<SkillProficiencyDto> getSkills() { return skills; }
    public void setSkills(List<SkillProficiencyDto> skills) { this.skills = skills; }
    public List<SubjectScoreDto> getSubjects() { return subjects; }
    public void setSubjects(List<SubjectScoreDto> subjects) { this.subjects = subjects; }
    public List<AchievementDto> getAchievements() { return achievements; }
    public void setAchievements(List<AchievementDto> achievements) { this.achievements = achievements; }

    public boolean isResumeUploaded() { return resumeUploaded; }
    public void setResumeUploaded(boolean resumeUploaded) { this.resumeUploaded = resumeUploaded; }
}
