export interface AuthResponse {
  token: string;
  type: string;
  userId: number;
  name: string;
  email: string;
  role: 'CUSTOMER' | 'MERCHANT';
  phoneNumber?: string;
  address?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  role: 'CUSTOMER' | 'MERCHANT';
  phoneNumber?: string;
  address?: string;
}

export interface UserProfile {
  userId: number;
  name: string;
  email: string;
  role: 'CUSTOMER' | 'MERCHANT';
  phoneNumber?: string;
  address?: string;
  loyaltyPoints?: number;
  lifetimePoints?: number;
  tier?: string;
  createdAt?: string;
}

export interface LoyaltyTransaction {
  id: number;
  orderId?: number;
  points: number;
  reason: string;
  createdAt: string;
}

export interface LoyaltySummary {
  userId: number;
  loyaltyPoints: number;
  lifetimePoints: number;
  tier: string;
  multiplier: number;
  profileBonusAwarded?: boolean;
  firstOrderBonusAwarded?: boolean;
  transactions: LoyaltyTransaction[];
}

export interface UpdateProfileRequest {
  name?: string;
  phoneNumber?: string;
  address?: string;
}
