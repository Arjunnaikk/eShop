export interface CartItem {
  cartItemId: number;
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
  subTotal: number;
}

export interface CartResponse {
  cartId: number;
  userId: number;
  items: CartItem[];
  totalItemsCount: number;
  totalAmount: number;
}
