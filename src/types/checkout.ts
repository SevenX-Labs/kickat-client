export type CheckoutPaymentMethodType = 'UPI' | 'CARD' | 'WALLET' | 'NETBANKING' | 'COD';

export type WalletProviderType = 'GPAY' | 'PHONEPE' | 'PAYTM' | 'AMAZON_PAY';

export interface CheckoutFees {
  subtotal: number;
  deliveryFee: number;
  freeDeliveryThreshold?: number;
  gstPercentage?: number;
  gstAppliesToDelivery?: boolean;
  gstAmount: number;
  extraFeeName?: string | null;
  extraFeeAmount?: number;
  isExtraFeeCompulsory?: boolean;
  codFee: number;
  grandTotal: number;
  couponCode?: string | null;
  couponDiscount?: number;
  couponAutoApplied?: boolean;
  coinsUsed?: number;
  coinDiscount?: number;
  scratchCard?: PublicScratchCard | null;
}

export interface CheckoutSummary extends CheckoutFees {
  itemCount: number;
}

export interface StockReservation {
  reservationId: string;
  expiresAt: string;
}

export interface CheckoutAddress {
  id: string;
  userId?: string;
  fullName?: string;
  phone?: string;
  houseFlat?: string;
  houseNumber?: string;
  buildingStreet?: string;
  street?: string;
  landmark?: string | null;
  city: string;
  state: string;
  country?: string;
  pincode: string;
  type?: 'HOME' | 'WORK' | 'OTHER';
  isDefault?: boolean;
  deliveryInstructions?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface BuyNowItemDto {
  productId: string;
  variantId?: string;
  quantity: number;
}

export interface BuyNowSessionItem {
  productId: string;
  variantId?: string | null;
  quantity: number;
  title: string;
  variantName?: string | null;
  sku?: string | null;
  image?: string | null;
  price: number;
  originalPrice?: number | null;
  itemTotal: number;
}

import type { KickCoinsQuote, PublicScratchCard } from '@/services/kickcoinsService';

export interface CheckoutResponse {
  success: boolean;
  isBuyNow?: boolean;
  buyNowItem?: BuyNowSessionItem;
  summary: CheckoutSummary;
  coupon?: {
    id: string;
    code: string;
    title: string;
    discountRupees: number;
    discountPaise: number;
    autoApplied?: boolean;
  } | null;
  kickcoins?: KickCoinsQuote;
  addresses: CheckoutAddress[];
  paymentMethods: string[];
  stockReservation: StockReservation;
}

export interface CreateAddressInlineDto {
  fullName: string;
  phone: string;
  houseNumber: string;
  street: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  type?: 'HOME' | 'WORK' | 'OTHER';
}

export interface ValidateAddressDto {
  addressId?: string;
  address?: CreateAddressInlineDto;
}

export interface ValidateAddressResponse {
  success: boolean;
  serviceable: boolean;
  deliveryCharge: number;
  estimatedDays?: string;
  address?: CheckoutAddress;
  message?: string;
}

export interface PaymentMethodItem {
  type: CheckoutPaymentMethodType;
  name: string;
  available: boolean;
  extraFee?: number;
  reason?: string;
}

export interface PaymentMethodsResponse {
  success: boolean;
  orderAmount: number;
  pincode: string;
  methods: PaymentMethodItem[];
}

export interface PlaceOrderDto {
  addressId: string;
  paymentMethod: CheckoutPaymentMethodType;
  deliveryInstructions?: string;
  upiId?: string;
  savedCardId?: string;
  walletProvider?: WalletProviderType;
  bankCode?: string;
  expectedTotal?: number;
  applyExtraFee?: boolean;
  buyNowItem?: BuyNowItemDto;
  useKickCoins?: boolean;
  hasActiveCoupon?: boolean;
  couponCode?: string;
  skipAutoApply?: boolean;
}

/**
 * Gateway order returned alongside a PENDING (unpaid) online order, so the
 * Razorpay checkout can be opened without a second round-trip. Null when the
 * backend could not prepare one — the client then falls back to
 * POST /payments/create-order.
 */
export interface PlaceOrderPaymentInit {
  paymentId: string;
  razorpayOrderId?: string | null;
  amount: number;
  currency: string;
  status: string;
  paymentMethod: string;
  key?: string;
}

export interface PlaceOrderResponse {
  success: boolean;
  message: string;
  orderId: string;
  orderNumber: string;
  status: string;
  grandTotal: number;
  couponCode?: string | null;
  couponDiscount?: number;
  couponAutoApplied?: boolean;
  coinsUsed?: number;
  coinDiscount?: number;
  scratchCard?: PublicScratchCard | null;
  /**
   * True when the order is created hidden and still needs an online payment.
   * The order does not exist for the customer until the payment is verified.
   */
  requiresPayment?: boolean;
  payment?: PlaceOrderPaymentInit | null;
}
