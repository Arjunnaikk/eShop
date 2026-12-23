export interface OrderItem {
  orderItemId?: number;
  productId: number;
  productName: string;
  price?: number;
  unitPrice?: number;
  quantity: number;
  subTotal: number;
  merchantId?: number;
  itemStatus?: string;
  refundReason?: string;
  deliveredAt?: string;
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
  refundReason?: string;
  deliveredAt?: string;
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
