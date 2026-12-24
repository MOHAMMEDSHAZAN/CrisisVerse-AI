package com.crisisverse.campaign.repository;

import com.crisisverse.campaign.entity.PlayerCampaignProgress;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerCampaignProgressRepository extends JpaRepository<PlayerCampaignProgress, String> {
    List<PlayerCampaignProgress> findAllByUserId(String userId);
    Optional<PlayerCampaignProgress> findByUserIdAndMissionId(String userId, String missionId);
}
