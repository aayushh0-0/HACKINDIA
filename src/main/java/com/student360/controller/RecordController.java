package com.student360.controller;

import com.student360.entity.record.PortfolioRecord;
import com.student360.service.RecordService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

import java.util.stream.Collectors;

/**
 * REST API for Student360 records. Payloads are stored and returned as raw JSON,
 * so the browser gets back exactly the object it saved.
 *
 *   GET    /api/records/{kind}?studentId=1
 *   PUT    /api/records/{kind}/{id}?studentId=1&status=VERIFIED   (body = record JSON)
 *   DELETE /api/records/{kind}/{id}
 */
@RestController
@RequestMapping("/api/records")
public class RecordController {

    private final RecordService recordService;

    public RecordController(RecordService recordService) {
        this.recordService = recordService;
    }

    @GetMapping(value = "/{kind}", produces = MediaType.APPLICATION_JSON_VALUE)
    public String list(@PathVariable String kind, @RequestParam(required = false) Long studentId) {
        return recordService.list(kind, studentId).stream()
                .map(PortfolioRecord::getPayload)
                .collect(Collectors.joining(",", "[", "]"));
    }

    @PutMapping(value = "/{kind}/{id}", consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public String save(
            @PathVariable String kind,
            @PathVariable String id,
            @RequestParam Long studentId,
            @RequestParam(required = false) String status,
            @RequestBody String payload
    ) {
        return recordService.save(kind, id, studentId, status, payload).getPayload();
    }

    @DeleteMapping("/{kind}/{id}")
    public void delete(@PathVariable String kind, @PathVariable String id) {
        recordService.delete(kind, id);
    }
}
