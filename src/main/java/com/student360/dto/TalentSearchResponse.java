package com.student360.dto;

import java.util.List;

public class TalentSearchResponse {
    private List<RankedCandidateDto> candidates;
    private long tierInsightCount;

    public List<RankedCandidateDto> getCandidates() { return candidates; }
    public void setCandidates(List<RankedCandidateDto> candidates) { this.candidates = candidates; }
    public long getTierInsightCount() { return tierInsightCount; }
    public void setTierInsightCount(long tierInsightCount) { this.tierInsightCount = tierInsightCount; }
}
