package com.student360.dto;

import com.student360.enums.Role;

import java.util.List;

public class SessionResponse {
    private Long id;
    private String name;
    private String email;
    private String phone;
    private Role role;
    private Long studentId;
    private List<Long> childIds;
    private Long facultyId;
    private Long recruiterId;
    private Long administrationId;
    private String company;
    private String institution;
    private String message;

    public SessionResponse() {
    }

    public SessionResponse(String message, Long id, String name, String email, String phone, Role role) {
        this.message = message;
        this.id = id;
        this.name = name;
        this.email = email;
        this.phone = phone;
        this.role = role;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }
    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }
    public List<Long> getChildIds() { return childIds; }
    public void setChildIds(List<Long> childIds) { this.childIds = childIds; }
    public Long getFacultyId() { return facultyId; }
    public void setFacultyId(Long facultyId) { this.facultyId = facultyId; }
    public Long getRecruiterId() { return recruiterId; }
    public void setRecruiterId(Long recruiterId) { this.recruiterId = recruiterId; }
    public Long getAdministrationId() { return administrationId; }
    public void setAdministrationId(Long administrationId) { this.administrationId = administrationId; }
    public String getCompany() { return company; }
    public void setCompany(String company) { this.company = company; }
    public String getInstitution() { return institution; }
    public void setInstitution(String institution) { this.institution = institution; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
