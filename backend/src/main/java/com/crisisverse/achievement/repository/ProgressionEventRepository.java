package com.crisisverse.achievement.repository;

import com.crisisverse.achievement.entity.ProgressionEvent;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProgressionEventRepository extends JpaRepository<ProgressionEvent, String> {
    boolean existsByEventKey(String eventKey);
}
