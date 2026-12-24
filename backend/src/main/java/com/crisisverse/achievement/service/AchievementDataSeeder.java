package com.crisisverse.achievement.service;

import com.crisisverse.achievement.entity.Achievement;
import com.crisisverse.achievement.repository.AchievementRepository;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(2)
public class AchievementDataSeeder implements ApplicationRunner {
    private final AchievementRepository achievementRepository;

    public AchievementDataSeeder(AchievementRepository achievementRepository) {
        this.achievementRepository = achievementRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<Achievement> catalog = List.of(
                new Achievement("first-responder", "First Responder", "Complete any verified campaign mission.", 150, "CAMPAIGN"),
                new Achievement("flood-commander", "Flood Commander", "Complete M-01 Operation Rising Waters (verified).", 200, "CAMPAIGN"),
                new Achievement("faultline-specialist", "Faultline Specialist", "Complete M-02 Faultline Protocol (verified).", 250, "CAMPAIGN"),
                new Achievement("fire-suppression-expert", "Fire Suppression Expert", "Complete M-03 Ember Cascade (verified).", 250, "CAMPAIGN"),
                new Achievement("blackout-strategist", "Blackout Strategist", "Complete M-04 Blackout Protocol (verified).", 250, "CAMPAIGN"),
                new Achievement("chain-reaction-survivor", "Chain Reaction Survivor", "Complete M-05 Chain Reaction (verified).", 350, "CAMPAIGN"),
                new Achievement("resource-optimization-expert", "Resource Optimization Expert", "Complete a verified mission with >= 80% resource efficiency.", 300, "MASTERY"),
                new Achievement("crisis-master", "Crisis Master", "Complete all five campaign missions (verified).", 500, "MASTERY"));

        for (Achievement a : catalog) {
            if (!achievementRepository.existsById(a.getId())) {
                achievementRepository.save(a);
            }
        }
    }
}
