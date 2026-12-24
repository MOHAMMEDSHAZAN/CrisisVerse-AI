package com.crisisverse.achievement.repository;

import com.crisisverse.achievement.entity.Achievement;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AchievementRepository extends JpaRepository<Achievement, String> {}
