export interface Product {
  id: number;
  name: string;
  description: string;
  category: string;
  price: number;
  stockQuantity: number;
  merchantId?: number;
  imageUrl?: string;
  createdAt?: string;
}

export interface CreateProductRequest {
  name: string;
  description: string;
  category: string;
  price: number;
  stockQuantity: number;
  imageUrl?: string;
}

export interface ProductReview {
  id: number;
  productId: number;
  userId: number;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface ProductReviewSummary {
  productId: number;
  averageRating: number;
  reviewCount: number;
  reviews: ProductReview[];
}

export interface CreateReviewRequest {
  rating: number;
  comment: string;
  userName?: string;
}
