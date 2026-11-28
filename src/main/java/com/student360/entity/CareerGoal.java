package com.student360.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "career_goals")
public class CareerGoal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String slug;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String field;

    @Column(name = "default_course", nullable = false)
    private String defaultCourse;

    private String icon;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getField() { return field; }
    public void setField(String field) { this.field = field; }
    public String getDefaultCourse() { return defaultCourse; }
    public void setDefaultCourse(String defaultCourse) { this.defaultCourse = defaultCourse; }
    public String getIcon() { return icon; }
    public void setIcon(String icon) { this.icon = icon; }
}
