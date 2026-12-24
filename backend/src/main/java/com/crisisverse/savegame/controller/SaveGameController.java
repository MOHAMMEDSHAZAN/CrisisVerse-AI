package com.crisisverse.savegame.controller;

import com.crisisverse.auth.token.AuthenticatedPrincipal;
import com.crisisverse.common.ApiException;
import com.crisisverse.savegame.service.SaveGameService;
import com.crisisverse.savegame.service.SaveGameService.CreateSaveRequest;
import com.crisisverse.savegame.service.SaveGameService.RenameSaveRequest;
import com.crisisverse.savegame.service.SaveGameService.SaveDetailView;
import com.crisisverse.savegame.service.SaveGameService.SaveMetadataView;
import com.crisisverse.savegame.service.SaveGameService.SaveVersionDetailView;
import com.crisisverse.savegame.service.SaveGameService.SaveVersionMetadataView;
import com.crisisverse.savegame.service.SaveGameService.UpdateSaveRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/saves")
public class SaveGameController {
    private final SaveGameService saveGameService;

    public SaveGameController(SaveGameService saveGameService) {
        this.saveGameService = saveGameService;
    }

    @PostMapping
    public ResponseEntity<SaveMetadataView> createSave(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody CreateSaveRequest request) {
        SaveMetadataView created = saveGameService.createSave(principal.userId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .eTag("\"rev-" + created.currentRevision() + "\"")
                .body(created);
    }

    @PutMapping("/autosave")
    public ResponseEntity<SaveMetadataView> upsertAutosave(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @Valid @RequestBody CreateSaveRequest request) {
        SaveMetadataView saved = saveGameService.upsertAutosave(principal.userId(), request);
        return ResponseEntity.ok()
                .eTag("\"rev-" + saved.currentRevision() + "\"")
                .body(saved);
    }

    @GetMapping
    public Page<SaveMetadataView> listSaves(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PageableDefault(size = 20, sort = "updatedAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return saveGameService.listSaves(principal.userId(), pageable);
    }

    @GetMapping("/{saveId}")
    public ResponseEntity<SaveDetailView> getSave(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String saveId) {
        SaveDetailView detail = saveGameService.getSave(principal.userId(), saveId);
        return ResponseEntity.ok()
                .eTag("\"rev-" + detail.metadata().currentRevision() + "\"")
                .body(detail);
    }

    @PutMapping("/{saveId}")
    public ResponseEntity<SaveMetadataView> updateSave(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String saveId,
            @RequestHeader(value = "If-Match", required = false) String ifMatchHeader,
            @Valid @RequestBody UpdateSaveRequest request) {
        Integer ifMatchRevision = parseIfMatchRevision(ifMatchHeader);
        SaveMetadataView updated = saveGameService.updateSave(principal.userId(), saveId, ifMatchRevision, request);
        return ResponseEntity.ok()
                .eTag("\"rev-" + updated.currentRevision() + "\"")
                .body(updated);
    }

    @PatchMapping("/{saveId}/metadata")
    public SaveMetadataView renameSave(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String saveId,
            @Valid @RequestBody RenameSaveRequest request) {
        return saveGameService.renameSave(principal.userId(), saveId, request);
    }

    @DeleteMapping("/{saveId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSave(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String saveId) {
        saveGameService.deleteSave(principal.userId(), saveId);
    }

    @GetMapping("/{saveId}/versions")
    public List<SaveVersionMetadataView> listVersions(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String saveId) {
        return saveGameService.listVersions(principal.userId(), saveId);
    }

    @GetMapping("/{saveId}/versions/{versionId}")
    public SaveVersionDetailView getVersion(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String saveId,
            @PathVariable String versionId) {
        return saveGameService.getVersion(principal.userId(), saveId, versionId);
    }

    @PostMapping("/{saveId}/versions/{versionId}/restore")
    public ResponseEntity<SaveMetadataView> restoreVersion(
            @AuthenticationPrincipal AuthenticatedPrincipal principal,
            @PathVariable String saveId,
            @PathVariable String versionId) {
        SaveMetadataView restored = saveGameService.restoreVersion(principal.userId(), saveId, versionId);
        return ResponseEntity.ok()
                .eTag("\"rev-" + restored.currentRevision() + "\"")
                .body(restored);
    }

    private Integer parseIfMatchRevision(String header) {
        if (header == null || header.isBlank()) {
            return null;
        }
        String cleaned = header.trim().replace("\"", "");
        if (cleaned.startsWith("rev-")) {
            cleaned = cleaned.substring(4);
        }
        try {
            return Integer.parseInt(cleaned);
        } catch (NumberFormatException ex) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST, "INVALID_IF_MATCH", "If-Match header must be a valid revision ETag.");
        }
    }
}
