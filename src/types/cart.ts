export interface CartItemProduct {
  id: string;
  name: string;
  slug?: string;
  price: number;
  discountPrice?: number | null;
  vipPrice?: number | null;
  imageUrl?: string | null;
  images?: string[];
  stock?: number;
  category?: {
    id: string;
    name: string;
    slug: string;
  } | null;
}

export interface CartItemVariant {
  id: string;
  name: string;
  price: number;
  discountPrice?: number | null;
  vipPrice?: number | null;
  stock?: number;
  imageUrl?: string | null;
  images?: string[];
}

export interface CartItem {
  id: string;
  productId: string;
  variantId?: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  product: CartItemProduct;
  variant?: CartItemVariant | null;
}

export interface CartSummary {
  itemCount: number;
  subtotal: number;
  productDiscount?: number;
  deliveryFee?: number;
  isFreeDelivery?: boolean;
  freeDeliveryThreshold?: number;
  taxAmount?: number;
  tax?: number;
  gstAmount?: number;
  gstPercentage?: number;
  platformFee?: number;
  extraFeeAmount?: number;
  extraFeeName?: string | null;
  codFee?: number;
  totalAmount?: number;
  total?: number;
  grandTotal?: number;
}

export interface CartResponse {
  success: boolean;
  sessionId?: string;
  summary: CartSummary;
  items: CartItem[];
  message?: string;
}

export interface BuyNowResponse {
  success: boolean;
  message?: string;
  buyNowItem: {
    productId: string;
    productName: string;
    variantId?: string | null;
    variantName?: string | null;
    quantity: number;
    unitPrice: number;
    subtotal?: number;
    deliveryFee?: number;
    isFreeDelivery?: boolean;
    taxAmount?: number;
    gstAmount?: number;
    platformFee?: number;
    totalAmount?: number;
    grandTotal?: number;
  };
}
