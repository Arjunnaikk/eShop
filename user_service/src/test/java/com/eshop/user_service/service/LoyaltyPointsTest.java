package com.eshop.user_service.service;

import com.eshop.user_service.dto.LoyaltyDto;
import com.eshop.user_service.dto.UserRequest;
import com.eshop.user_service.entity.LoyaltyTransaction;
import com.eshop.user_service.entity.Role;
import com.eshop.user_service.entity.User;
import com.eshop.user_service.exception.BadRequestException;
import com.eshop.user_service.repository.LoyaltyTransactionRepository;
import com.eshop.user_service.repository.UserRepository;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class LoyaltyPointsTest {

    private UserService createUserService(User user, List<LoyaltyTransaction> ledger) {
        UserRepository userRepo = (UserRepository) Proxy.newProxyInstance(
                UserRepository.class.getClassLoader(),
                new Class<?>[]{UserRepository.class},
                (proxy, method, args) -> {
                    if ("findById".equals(method.getName()) && user.getUserId().equals(args[0])) {
                        return Optional.of(user);
                    }
                    if ("save".equals(method.getName())) {
                        return args[0];
                    }
                    throw new UnsupportedOperationException("Unexpected UserRepository call: " + method.getName());
                }
        );

        LoyaltyTransactionRepository txRepo = (LoyaltyTransactionRepository) Proxy.newProxyInstance(
                LoyaltyTransactionRepository.class.getClassLoader(),
                new Class<?>[]{LoyaltyTransactionRepository.class},
                (proxy, method, args) -> {
                    if ("save".equals(method.getName())) {
                        LoyaltyTransaction tx = (LoyaltyTransaction) args[0];
                        ledger.add(tx);
                        return tx;
                    }
                    if ("findByUserIdOrderByCreatedAtDesc".equals(method.getName())) {
                        return ledger;
                    }
                    throw new UnsupportedOperationException("Unexpected LoyaltyTransactionRepository call: " + method.getName());
                }
        );

        return new UserService(userRepo, txRepo, null, null);
    }

    @Test
    void profileCompletionAwards50PointsOnce() {
        User user = new User();
        user.setUserId(1L);
        user.setName("Alice");
        user.setEmail("alice@example.com");
        user.setRole(Role.CUSTOMER);

        List<LoyaltyTransaction> ledger = new ArrayList<>();
        UserService service = createUserService(user, ledger);

        var profile = service.updateUserProfile(1L, new UserRequest.UpdateProfile("Alice", "9999999999", "123 Main St"));
        assertEquals(50, profile.loyaltyPoints());
        assertEquals(1, ledger.size());

        // Second update must not re-award the profile bonus
        var second = service.updateUserProfile(1L, new UserRequest.UpdateProfile("Alice B", "9999999999", "456 Main St"));
        assertEquals(50, second.loyaltyPoints());
        assertEquals(1, ledger.size());
    }

    @Test
    void awardAndRedeemRespectFirstOrderBonusAnd50PercentCap() {
        User user = new User();
        user.setUserId(2L);
        user.setName("Bob");
        user.setEmail("bob@example.com");
        user.setRole(Role.CUSTOMER);

        List<LoyaltyTransaction> ledger = new ArrayList<>();
        UserService service = createUserService(user, ledger);

        // Order of ₹500 => 5 spend pts + 100 first-order bonus = 105 pts
        LoyaltyDto.AwardOrderResponse awarded = service.awardOrderPoints(2L, new LoyaltyDto.AwardOrderRequest(10L, BigDecimal.valueOf(500)));
        assertEquals(105, awarded.pointsEarned());
        assertEquals(105, awarded.totalPoints());

        // Redeem on a ₹150 order => capped at 50% (75 pts), leaving 30 pts
        LoyaltyDto.RedeemResponse redeemed = service.redeemPoints(2L, new LoyaltyDto.RedeemRequest(11L, BigDecimal.valueOf(150)));
        assertEquals(75, redeemed.pointsRedeemed());
        assertEquals(BigDecimal.valueOf(75), redeemed.discountAmount());
        assertEquals(30, redeemed.remainingPoints());
    }

    @Test
    void registerRejectsPasswordShorterThan6Characters() {
        UserService service = new UserService(null, null, null, null);
        assertThrows(BadRequestException.class,
                () -> service.register(new UserRequest.Register("Test", "t@example.com", "12345", Role.CUSTOMER)));
    }
}
