package com.eshop.user_service.service;

import com.eshop.user_service.dto.LoyaltyDto;
import com.eshop.user_service.dto.UserRequest;
import com.eshop.user_service.dto.UserResponse;
import com.eshop.user_service.entity.LoyaltyTransaction;
import com.eshop.user_service.entity.Role;
import com.eshop.user_service.entity.User;
import com.eshop.user_service.exception.BadRequestException;
import com.eshop.user_service.exception.ConflictException;
import com.eshop.user_service.exception.ResourceNotFoundException;
import com.eshop.user_service.repository.LoyaltyTransactionRepository;
import com.eshop.user_service.repository.UserRepository;
import com.eshop.user_service.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private static final int PROFILE_COMPLETION_BONUS = 50;
    private static final int FIRST_ORDER_BONUS = 100;

    private final UserRepository userRepository;
    private final LoyaltyTransactionRepository loyaltyTransactionRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public UserResponse.Auth register(UserRequest.Register request) throws ConflictException {
        log.info("Registering user: {}", request.email());
        if (request.password() == null || request.password().length() < 6) {
            throw new BadRequestException("Password must be at least 6 characters");
        }
        // Step 1: Check duplicate email
        if (userRepository.existsByEmail(request.email())) {
            throw new ConflictException("Email is already registered: " + request.email());
        }

        // Step 2: Default to CUSTOMER if role is not passed
        Role role = (request.role() != null) ? request.role() : Role.CUSTOMER;

        // Step 3: Encrypt password with BCrypt
        String encryptedPassword = passwordEncoder.encode(request.password());

        // Step 4: Save new user to database
        User user = new User();
        user.setName(request.name());
        user.setEmail(request.email());
        user.setPassword(encryptedPassword);
        user.setRole(role);
        user.setPhoneNumber(request.phoneNumber());
        user.setAddress(request.address());

        User savedUser = userRepository.save(user);
        grantProfileCompletionBonusIfEligible(savedUser);

        // Step 5: Generate JWT token immediately on register
        String token = jwtUtil.generateToken(
                savedUser.getUserId(),
                savedUser.getEmail(),
                savedUser.getRole().name()
        );

        return UserResponse.Auth.of(
                token,
                savedUser.getUserId(),
                savedUser.getName(),
                savedUser.getEmail(),
                savedUser.getRole(),
                savedUser.getPhoneNumber(),
                savedUser.getAddress()
        );
    }

    // 2. LOGIN USER
    public UserResponse.Auth login(UserRequest.Login request) {
        log.info("User login attempt: {}", request.email());
        // Step 1: Find user by email
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new BadRequestException("Invalid email or password"));

        // Step 2: Verify encrypted password
        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new BadRequestException("Invalid email or password");
        }

        // Step 3: Generate JWT token
        String token = jwtUtil.generateToken(
                user.getUserId(),
                user.getEmail(),
                user.getRole().name()
        );

        return UserResponse.Auth.of(
                token,
                user.getUserId(),
                user.getName(),
                user.getEmail(),
                user.getRole(),
                user.getPhoneNumber(),
                user.getAddress()
        );
    }

    // 3. GET USER PROFILE BY ID
    public UserResponse.Profile getUserProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        return UserResponse.Profile.from(user);
    }

    // 4. UPDATE USER PROFILE BY ID
    @Transactional
    public UserResponse.Profile updateUserProfile(Long userId, UserRequest.UpdateProfile request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        if (request.name() != null && !request.name().isBlank()) {
            user.setName(request.name());
        }
        if (request.phoneNumber() != null) {
            user.setPhoneNumber(request.phoneNumber());
        }
        if (request.address() != null) {
            user.setAddress(request.address());
        }

        User updated = userRepository.save(user);
        grantProfileCompletionBonusIfEligible(updated);
        return UserResponse.Profile.from(updated);
    }

    // 5. GET LOYALTY SUMMARY + HISTORY
    @Transactional(readOnly = true)
    public LoyaltyDto.Summary getLoyaltySummary(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        int lp = safeInt(user.getLoyaltyPoints());
        int lt = safeInt(user.getLifetimePoints());
        String tier = UserResponse.Profile.computeTier(lt);
        double multiplier = getTierMultiplier(lt);

        List<LoyaltyDto.TransactionItem> txItems = loyaltyTransactionRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(tx -> new LoyaltyDto.TransactionItem(
                        tx.getId(),
                        tx.getOrderId(),
                        tx.getPoints(),
                        tx.getReason(),
                        tx.getCreatedAt()
                ))
                .toList();

        return new LoyaltyDto.Summary(
                userId,
                lp,
                lt,
                tier,
                multiplier,
                Boolean.TRUE.equals(user.getProfileBonusAwarded()),
                Boolean.TRUE.equals(user.getFirstOrderBonusAwarded()),
                txItems
        );
    }

    // 6. REDEEM POINTS AT CHECKOUT (1 pt = ₹1, capped at 50% of orderAmount)
    @Transactional
    public LoyaltyDto.RedeemResponse redeemPoints(Long userId, LoyaltyDto.RedeemRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        int currentPoints = safeInt(user.getLoyaltyPoints());
        if (currentPoints <= 0 || request.orderAmount() == null || request.orderAmount().compareTo(BigDecimal.ZERO) <= 0) {
            return new LoyaltyDto.RedeemResponse(0, BigDecimal.ZERO, currentPoints);
        }

        int maxAllowedDiscount = request.orderAmount()
                .multiply(BigDecimal.valueOf(0.50))
                .setScale(0, RoundingMode.FLOOR)
                .intValue();

        int pointsToRedeem = Math.min(currentPoints, Math.max(0, maxAllowedDiscount));
        if (pointsToRedeem <= 0) {
            return new LoyaltyDto.RedeemResponse(0, BigDecimal.ZERO, currentPoints);
        }

        int remaining = currentPoints - pointsToRedeem;
        user.setLoyaltyPoints(remaining);
        userRepository.save(user);

        recordTransaction(userId, request.orderId(), -pointsToRedeem,
                request.orderId() != null ? "Redeemed on Order #" + request.orderId() : "Redeemed at checkout");

        return new LoyaltyDto.RedeemResponse(pointsToRedeem, BigDecimal.valueOf(pointsToRedeem), remaining);
    }

    // 7. AWARD POINTS WHEN ORDER IS CONFIRMED (1 pt per ₹100 * tier multiplier + first-order bonus)
    @Transactional
    public LoyaltyDto.AwardOrderResponse awardOrderPoints(Long userId, LoyaltyDto.AwardOrderRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        int lifetime = safeInt(user.getLifetimePoints());
        int current = safeInt(user.getLoyaltyPoints());
        double multiplier = getTierMultiplier(lifetime);

        int basePoints = 0;
        if (request.orderAmount() != null && request.orderAmount().compareTo(BigDecimal.valueOf(100)) >= 0) {
            int hundreds = request.orderAmount().divide(BigDecimal.valueOf(100), 0, RoundingMode.FLOOR).intValue();
            basePoints = Math.max(1, (int) Math.floor(hundreds * multiplier));
        }

        int totalEarned = 0;
        if (basePoints > 0) {
            totalEarned += basePoints;
            recordTransaction(userId, request.orderId(), basePoints, "Order #" + request.orderId() + " confirmed");
        }

        if (!Boolean.TRUE.equals(user.getFirstOrderBonusAwarded())) {
            user.setFirstOrderBonusAwarded(true);
            totalEarned += FIRST_ORDER_BONUS;
            recordTransaction(userId, request.orderId(), FIRST_ORDER_BONUS, "First order bonus");
        }

        if (totalEarned > 0) {
            user.setLoyaltyPoints(current + totalEarned);
            user.setLifetimePoints(lifetime + totalEarned);
            userRepository.save(user);
        }

        int updatedLifetime = safeInt(user.getLifetimePoints());
        return new LoyaltyDto.AwardOrderResponse(totalEarned, safeInt(user.getLoyaltyPoints()),
                UserResponse.Profile.computeTier(updatedLifetime));
    }

    // 8. REVERSE / REFUND POINTS ON CANCEL OR FAILED PAYMENT
    @Transactional
    public void reverseOrderPoints(Long userId, LoyaltyDto.ReverseRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        int current = safeInt(user.getLoyaltyPoints());
        int lifetime = safeInt(user.getLifetimePoints());
        boolean changed = false;

        if (request.pointsToRefund() > 0) {
            current += request.pointsToRefund();
            changed = true;
            recordTransaction(userId, request.orderId(), request.pointsToRefund(),
                    request.reason() != null ? request.reason() : "Points refunded for Order #" + request.orderId());
        }

        if (request.pointsToDeduct() > 0) {
            int deducted = Math.min(current, request.pointsToDeduct());
            current -= deducted;
            lifetime = Math.max(0, lifetime - request.pointsToDeduct());
            changed = true;
            if (deducted > 0) {
                recordTransaction(userId, request.orderId(), -deducted,
                        "Reversed points for cancelled Order #" + request.orderId());
            }
        }

        if (changed) {
            user.setLoyaltyPoints(current);
            user.setLifetimePoints(lifetime);
            userRepository.save(user);
        }
    }

    private void grantProfileCompletionBonusIfEligible(User user) {
        if (Boolean.TRUE.equals(user.getProfileBonusAwarded())) {
            return;
        }
        boolean hasPhone = user.getPhoneNumber() != null && !user.getPhoneNumber().isBlank();
        boolean hasAddress = user.getAddress() != null && !user.getAddress().isBlank();
        if (hasPhone && hasAddress) {
            user.setProfileBonusAwarded(true);
            user.setLoyaltyPoints(safeInt(user.getLoyaltyPoints()) + PROFILE_COMPLETION_BONUS);
            user.setLifetimePoints(safeInt(user.getLifetimePoints()) + PROFILE_COMPLETION_BONUS);
            userRepository.save(user);
            recordTransaction(user.getUserId(), null, PROFILE_COMPLETION_BONUS, "Profile completion bonus");
            log.info("Awarded {} profile completion loyalty points to user #{}", PROFILE_COMPLETION_BONUS, user.getUserId());
        }
    }

    private void recordTransaction(Long userId, Long orderId, int points, String reason) {
        LoyaltyTransaction tx = new LoyaltyTransaction();
        tx.setUserId(userId);
        tx.setOrderId(orderId);
        tx.setPoints(points);
        tx.setReason(reason);
        loyaltyTransactionRepository.save(tx);
    }

    private int safeInt(Integer val) {
        return val != null ? val : 0;
    }

    private double getTierMultiplier(int lifetimePoints) {
        if (lifetimePoints >= 2000) return 1.5;
        if (lifetimePoints >= 500) return 1.25;
        return 1.0;
    }
}
