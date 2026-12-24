package com.crisisverse.achievement.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "achievements")
public class Achievement {
    @Id
    @Column(length = 60)
    private String id;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(nullable = false, length = 300)
    private String description;

    @Column(name = "xp_reward", nullable = false)
    private int xpReward;

    @Column(nullable = false, length = 30)
    private String category;

    protected Achievement() {}

    public Achievement(String id, String title, String description, int xpReward, String category) {
        this.id = id;
        this.title = title;
        this.description = description;
        this.xpReward = xpReward;
        this.category = category;
    }

    public String getId() { return id; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public int getXpReward() { return xpReward; }
    public String getCategory() { return category; }
}
