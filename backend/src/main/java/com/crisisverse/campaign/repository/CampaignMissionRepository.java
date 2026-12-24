package com.crisisverse.campaign.repository;

import com.crisisverse.campaign.entity.CampaignMission;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampaignMissionRepository extends JpaRepository<CampaignMission, String> {
    List<CampaignMission> findAllByOrderByMissionCodeAsc();
}
