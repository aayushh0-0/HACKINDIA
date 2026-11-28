package com.student360.entity;

import com.student360.enums.CollegeTier;
import jakarta.persistence.*;

@Entity
@Table(name = "institutions")
public class Institution {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CollegeTier tier;

    private String city;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public CollegeTier getTier() { return tier; }
    public void setTier(CollegeTier tier) { this.tier = tier; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
}
