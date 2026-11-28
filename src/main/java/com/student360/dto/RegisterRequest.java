package com.student360.dto;

import com.student360.enums.Role;

public class RegisterRequest {
    private String name;
    private String email;
    private String phone;
    private String password;
    private Role role;
    private String goalId;
    private Long childStudentId;
    private String institution;
    private String company;
    private String designation;

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }
    public String getGoalId() { return goalId; }
    public void setGoalId(String goalId) { this.goalId = goalId; }
    public Long getChildStudentId() { return childStudentId; }
    public void setChildStudentId(Long childStudentId) { this.childStudentId = childStudentId; }
    public String getInstitution() { return institution; }
    public void setInstitution(String institution) { this.institution = institution; }
    public String getCompany() { return company; }
    public void setCompany(String company) { this.company = company; }
    public String getDesignation() { return designation; }
    public void setDesignation(String designation) { this.designation = designation; }
}
