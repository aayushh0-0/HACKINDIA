package com.student360.controller;

import com.student360.entity.record.PortfolioRecord;
import com.student360.repository.CocurricularProofStore;
import com.student360.service.RecordService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.stream.Collectors;

/**
 * REST API for Student360 records. Payloads are stored and returned as raw JSON,
 * so the browser gets back exactly the object it saved.
 *
 *   GET    /api/records/{kind}?studentId=1
 *   PUT    /api/records/{kind}/{id}?studentId=1&status=VERIFIED   (body = record JSON)
 *   POST   /api/records/cocurricular/{id}/with-proof              (multipart activity + proof)
 *   GET    /api/records/cocurricular/{id}/proof                   (inline proof preview)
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

    @PostMapping(value = "/cocurricular/{id}/with-proof", consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
            produces = MediaType.APPLICATION_JSON_VALUE)
    public String saveCocurricularWithProof(
            @PathVariable String id,
            @RequestParam("studentId") Long studentId,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam("payload") String payload,
            @RequestParam("file") MultipartFile file
    ) {
        return recordService.saveCocurricularWithProof(id, studentId, status, payload, file).getPayload();
    }

    @GetMapping("/cocurricular/{id}/proof")
    public ResponseEntity<byte[]> cocurricularProof(@PathVariable String id) {
        CocurricularProofStore.Proof proof = recordService.getCocurricularProof(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(proof.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline()
                        .filename(proof.fileName(), StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(proof.data());
    }

    @DeleteMapping("/{kind}/{id}")
    public void delete(@PathVariable String kind, @PathVariable String id) {
        recordService.delete(kind, id);
    }
}
