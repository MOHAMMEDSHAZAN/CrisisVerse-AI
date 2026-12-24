package com.crisisverse.achievement.repository;

import com.crisisverse.achievement.entity.PlayerAchievement;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerAchievementRepository extends JpaRepository<PlayerAchievement, String> {
    List<PlayerAchievement> findAllByUserId(String userId);
    boolean existsByUserIdAndAchievementId(String userId, String achievementId);
    long countByUserId(String userId);
}
