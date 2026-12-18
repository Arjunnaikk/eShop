export interface OrderItem {
  productId: number;
  productName: string;
  price?: number;
  unitPrice?: number;
  quantity: number;
  subTotal: number;
}

export interface OrderResponse {
  orderId?: number;
  id?: number;
  userId: number;
  paymentMethod: string;
  status?: string;
  orderStatus?: string;
  totalAmount: number;
  pointsUsed?: number;
  discountAmount?: number;
  pointsEarned?: number;
  createdAt: string;
  items: OrderItem[];
}

export interface RecommendationItem {
  productId: number;
  productName: string;
  price: number;
  confidence: number;
  lift: number;
  coOccurrenceCount: number;
  reason: string;
}
