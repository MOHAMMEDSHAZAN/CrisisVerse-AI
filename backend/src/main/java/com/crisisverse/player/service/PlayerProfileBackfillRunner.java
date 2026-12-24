package com.crisisverse.player.service;

import com.crisisverse.auth.entity.UserAccount;
import com.crisisverse.auth.repository.UserAccountRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Idempotent startup runner that ensures any UserAccount created in Phase 5B
 * receives an initialized PlayerProfile without modifying existing accounts.
 */
@Component
@Order(3)
public class PlayerProfileBackfillRunner implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(PlayerProfileBackfillRunner.class);

    private final UserAccountRepository userRepository;
    private final PlayerProfileService profileService;

    public PlayerProfileBackfillRunner(
            UserAccountRepository userRepository,
            PlayerProfileService profileService) {
        this.userRepository = userRepository;
        this.profileService = profileService;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        int created = 0;
        for (UserAccount user : userRepository.findAll()) {
            var before = profileService.createProfileIfMissing(user.getId());
            if (before != null) created++;
        }
        if (created > 0) {
            log.debug("Verified player profiles for {} existing account(s).", created);
        }
    }
}
