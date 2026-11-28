package com.student360.dto;

public class InequalityPairDto {
    private StudentSummaryDto lowStudent;
    private StudentSummaryDto highStudent;
    private int fitA;
    private int fitB;
    private long gap;

    public StudentSummaryDto getLowStudent() { return lowStudent; }
    public void setLowStudent(StudentSummaryDto lowStudent) { this.lowStudent = lowStudent; }
    public StudentSummaryDto getHighStudent() { return highStudent; }
    public void setHighStudent(StudentSummaryDto highStudent) { this.highStudent = highStudent; }
    public int getFitA() { return fitA; }
    public void setFitA(int fitA) { this.fitA = fitA; }
    public int getFitB() { return fitB; }
    public void setFitB(int fitB) { this.fitB = fitB; }
    public long getGap() { return gap; }
    public void setGap(long gap) { this.gap = gap; }
}
