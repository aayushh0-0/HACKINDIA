package com.student360.dto;

public class SubjectScoreDto {
    private String name;
    private int score;

    public SubjectScoreDto() {
    }

    public SubjectScoreDto(String name, int score) {
        this.name = name;
        this.score = score;
    }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public int getScore() { return score; }
    public void setScore(int score) { this.score = score; }
}
