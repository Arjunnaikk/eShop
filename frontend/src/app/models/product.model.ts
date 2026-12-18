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
