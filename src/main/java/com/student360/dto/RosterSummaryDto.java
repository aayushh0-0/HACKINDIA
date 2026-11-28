package com.student360.dto;

public class RosterSummaryDto {
    private long total;
    private long onTrack;
    private long needsAttention;
    private long atRisk;

    public long getTotal() { return total; }
    public void setTotal(long total) { this.total = total; }
    public long getOnTrack() { return onTrack; }
    public void setOnTrack(long onTrack) { this.onTrack = onTrack; }
    public long getNeedsAttention() { return needsAttention; }
    public void setNeedsAttention(long needsAttention) { this.needsAttention = needsAttention; }
    public long getAtRisk() { return atRisk; }
    public void setAtRisk(long atRisk) { this.atRisk = atRisk; }
}
