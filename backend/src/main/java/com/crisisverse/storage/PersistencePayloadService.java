package com.crisisverse.storage;

import com.crisisverse.common.ApiException;
import com.fasterxml.jackson.core.JsonFactory;
import com.fasterxml.jackson.core.StreamReadConstraints;
import com.fasterxml.jackson.core.json.JsonReadFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class PersistencePayloadService {
    private final ObjectMapper strictMapper;
    private final StorageProperties storageProperties;

    public record ProcessedPayload(
            JsonNode parsedJson,
            byte[] compressedBytes,
            long uncompressedSizeBytes,
            long compressedSizeBytes,
            String sha256Hash) {}

    public PersistencePayloadService(StorageProperties storageProperties) {
        this.storageProperties = storageProperties;
        JsonFactory factory = JsonFactory.builder()
                .streamReadConstraints(StreamReadConstraints.builder()
                        .maxNestingDepth(storageProperties.getMaxJsonDepth())
                        .maxStringLength(2_100_000)
                        .build())
                .disable(JsonReadFeature.ALLOW_NON_NUMERIC_NUMBERS)
                .build();
        this.strictMapper = new ObjectMapper(factory);
    }

    public ProcessedPayload validateAndCompress(String rawJson, long maxBytes) {
        if (rawJson == null || rawJson.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PAYLOAD", "Payload JSON must not be empty.");
        }
        byte[] utf8 = rawJson.getBytes(StandardCharsets.UTF_8);
        if (utf8.length > maxBytes) {
            throw new ApiException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "PAYLOAD_TOO_LARGE",
                    "Payload exceeds maximum allowed size of " + maxBytes + " bytes.");
        }

        JsonNode root;
        try {
            root = strictMapper.readTree(utf8);
        } catch (IOException ex) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "MALFORMED_JSON",
                    "Payload is not valid strict JSON or exceeds nesting depth limits.");
        }
        if (root == null || !root.isObject()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PAYLOAD", "Payload root must be a JSON object.");
        }

        String hash = sha256Hex(utf8);
        byte[] compressed = gzipCompress(utf8);
        return new ProcessedPayload(root, compressed, utf8.length, compressed.length, hash);
    }

    public String decompressAndVerify(byte[] compressedBytes, String expectedSha256, long maxUncompressedBytes) {
        if (compressedBytes == null || compressedBytes.length == 0) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "CORRUPTED_STORAGE", "Stored payload is empty.");
        }
        byte[] raw = gzipDecompressBounded(compressedBytes, maxUncompressedBytes);
        String actualHash = sha256Hex(raw);
        if (!actualHash.equals(expectedSha256)) {
            throw new ApiException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "INTEGRITY_MISMATCH",
                    "Stored payload failed SHA-256 integrity verification.");
        }
        return new String(raw, StandardCharsets.UTF_8);
    }

    public JsonNode parseStrict(String rawJson) {
        try {
            return strictMapper.readTree(rawJson);
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MALFORMED_JSON", "Invalid JSON structure.");
        }
    }

    public String serializeCompact(JsonNode node) {
        try {
            return strictMapper.writeValueAsString(node);
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SERIALIZATION_ERROR", "Unable to serialize JSON node.");
        }
    }

    public String sha256Hex(byte[] data) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(data));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }

    private byte[] gzipCompress(byte[] input) {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream();
                GZIPOutputStream gzip = new GZIPOutputStream(baos)) {
            gzip.write(input);
            gzip.finish();
            return baos.toByteArray();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "COMPRESSION_ERROR", "Failed to compress payload.");
        }
    }

    private byte[] gzipDecompressBounded(byte[] compressed, long maxBytes) {
        try (ByteArrayInputStream bais = new ByteArrayInputStream(compressed);
                GZIPInputStream gzip = new GZIPInputStream(bais);
                ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            long totalRead = 0;
            int read;
            while ((read = gzip.read(buffer)) != -1) {
                totalRead += read;
                if (totalRead > maxBytes) {
                    throw new ApiException(
                            HttpStatus.UNPROCESSABLE_ENTITY,
                            "DECOMPRESSION_LIMIT_EXCEEDED",
                            "Compressed payload exceeds safe decompression limit.");
                }
                baos.write(buffer, 0, read);
            }
            return baos.toByteArray();
        } catch (ApiException ex) {
            throw ex;
        } catch (IOException ex) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "CORRUPTED_COMPRESSED_DATA",
                    "Failed to decompress stored payload.");
        }
    }
}
