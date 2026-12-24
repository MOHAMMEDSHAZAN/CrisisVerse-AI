package com.crisisverse.campaign.service;

import com.crisisverse.campaign.entity.CampaignMission;
import com.crisisverse.campaign.repository.CampaignMissionRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.InputStream;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(1)
public class CampaignDataSeeder implements ApplicationRunner {
    private final CampaignMissionRepository missionRepository;
    private final ObjectMapper objectMapper;

    public CampaignDataSeeder(
            CampaignMissionRepository missionRepository,
            ObjectMapper objectMapper) {
        this.missionRepository = missionRepository;
        this.objectMapper = objectMapper;
    }

    private record MissionSeedDto(
            String id,
            String missionCode,
            String title,
            String description,
            String disasterType,
            String difficulty,
            int durationSeconds,
            String scenarioVersion,
            String prerequisiteMissionId,
            String supportedModes,
            List<String> objectives) {}

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        ClassPathResource resource = new ClassPathResource("campaign/missions-v4.json");
        try (InputStream is = resource.getInputStream()) {
            List<MissionSeedDto> seeds = objectMapper.readValue(is, new TypeReference<>() {});
            for (MissionSeedDto s : seeds) {
                if (!missionRepository.existsById(s.id())) {
                    String objectivesJson = objectMapper.writeValueAsString(s.objectives());
                    missionRepository.save(new CampaignMission(
                            s.id(),
                            s.missionCode(),
                            s.title(),
                            s.description(),
                            s.disasterType(),
                            s.difficulty(),
                            objectivesJson,
                            s.durationSeconds(),
                            s.scenarioVersion(),
                            s.prerequisiteMissionId(),
                            s.supportedModes(),
                            true));
                }
            }
        }
    }
}
