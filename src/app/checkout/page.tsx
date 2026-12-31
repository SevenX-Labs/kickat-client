"use client";

import { useState, useEffect, useRef, useCallback, useMemo, Suspense } from 'react';
import dynamic from 'next/dynamic';
import KickCoinsBox from '@/components/kickcoins/KickCoinsBox';
import {
  KickCoinsQuote,
  PublicScratchCard,
  dispatchKickCoinsUpdated,
  kickcoinsService,
} from '@/services/kickcoinsService';
import CouponCard from '@/components/coupons/CouponCard';
import {
  CustomerCoupon,
  clearCheckoutCouponState,
  couponsService,
  formatRsAmount,
  getSavedCouponCode,
  isAutoCouponDismissed,
  setAutoCouponDismissed,
  setSavedCouponCode,
} from '@/services/couponsService';

const ScratchCardModal = dynamic(
  () => import('@/components/kickcoins/ScratchCardModal'),
  { ssr: false },
);
import Image from 'next/image';
import SafeImage from '@/components/ui/SafeImage';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Check,
  Truck,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Smartphone,
  ChevronDown,
  User,
  MapPin,
  Lock,
  Edit3,
  X,
  Shield,
  AlertCircle,
  Plus,
  Loader2,
  Calendar,
  Mail,
  Package,
  ShoppingBag,
  Heart,
  RotateCcw,
  Headphones,
  PawPrint,
  Sparkles,
  Wallet,
  Building2,
  AlertTriangle,
  QrCode,
  Copy,
  CheckCheck,
  Receipt,
  FileText,
  Download,
  Home,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { checkoutService } from '@/services/checkoutService';
import { orderService } from '@/services/orderService';
import { profileService, CreateAddressDto } from '@/services/profileService';
import { authService } from '@/services/authService';
import { UseLocationButton } from '@/components/ui/UseLocationButton';
import { DetectedAddress } from '@/services/locationService';
import {
  CheckoutResponse,
  CheckoutAddress,
  ValidateAddressResponse,
  PaymentMethodItem,
  CheckoutPaymentMethodType,
  PlaceOrderResponse,
  PlaceOrderDto,
} from '@/types/checkout';
import { paymentService } from '@/services/paymentService';
import { loadRazorpayScript } from '@/utils/razorpay';
import { PaymentMethodType, RazorpayOptions } from '@/types/payment';
import { AnimatedOrderButton } from './AnimatedOrderButton';
import styles from './Checkout.module.css';
import { cleanErrorText, getUserFriendlyErrorMessage } from '@/lib/errors';

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function CheckoutPageContent() {
  const { settings: publicSettings, delivery: publicDelivery, payment: publicPayment } = usePublicSettings();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isBuyNowParam = searchParams.get("buyNow") === "1";
  const buyNowProductId = searchParams.get("productId") || undefined;
  const buyNowVariantId = searchParams.get("variantId") || undefined;
  const buyNowQty = searchParams.get("qty") ? parseInt(searchParams.get("qty")!, 10) : 1;

  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { items: cartItems, refreshCart, isLoading: cartLoading } = useCart();

  // Step Management
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Checkout Session State
  const [checkoutData, setCheckoutData] = useState<CheckoutResponse | null>(null);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState<boolean>(true);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Address Management State
  const [savedAddresses, setSavedAddresses] = useState<CheckoutAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [isAddingNewAddress, setIsAddingNewAddress] = useState<boolean>(false);
  const [isValidatingAddress, setIsValidatingAddress] = useState<boolean>(false);
  const [addressValidation, setAddressValidation] = useState<ValidateAddressResponse | null>(null);
  const [addressValidationError, setAddressValidationError] = useState<string | null>(null);

  // New Address Form State
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [houseFlat, setHouseFlat] = useState('');
  const [buildingStreet, setBuildingStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [isSavingNewAddress, setIsSavingNewAddress] = useState(false);

  // Payment Methods State
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodItem[]>([]);
  const [isLoadingPaymentMethods, setIsLoadingPaymentMethods] = useState<boolean>(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<CheckoutPaymentMethodType>('COD');
  const [paymentMethodError, setPaymentMethodError] = useState<string | null>(null);
  const [upiId, setUpiId] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [showInstructions, setShowInstructions] = useState<boolean>(false);

  // Order Placement State
  const [isSubmittingOrder, setIsSubmittingOrder] = useState<boolean>(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlaceOrderResponse | null>(null);
  const [useKickCoins, setUseKickCoins] = useState<boolean>(false);
  const [kickCoinsQuote, setKickCoinsQuote] = useState<KickCoinsQuote | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<CustomerCoupon | null>(null);
  const [couponAutoApplied, setCouponAutoApplied] = useState<boolean>(false);
  const [couponNotice, setCouponNotice] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const lastCouponKeyRef = useRef<string | null>(null);
  const [successScratchCard, setSuccessScratchCard] = useState<PublicScratchCard | null>(null);
  const [showScratchModal, setShowScratchModal] = useState<boolean>(false);
  const [finalOrderedItems, setFinalOrderedItems] = useState<any[]>([]);
  const [finalSummary, setFinalSummary] = useState<any>(null);
  const [copiedOrderNumber, setCopiedOrderNumber] = useState<boolean>(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);
  const idempotencyKeyRef = useRef<string>(generateUUID());

  // Payment Lifecycle State
  const [paymentFlowState, setPaymentFlowState] = useState<'idle' | 'creating_order' | 'gateway_open' | 'verifying' | 'success' | 'failed' | 'cancelled'>('idle');
  const [paymentStatusText, setPaymentStatusText] = useState<string>('');
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [pendingOrderNumber, setPendingOrderNumber] = useState<string | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [cancelModalReason, setCancelModalReason] = useState<string | null>(null);

  // UI Accordions & Visuals
  const [isPriceDetailsOpen, setIsPriceDetailsOpen] = useState<boolean>(false);
  const [isPromoOpen, setIsPromoOpen] = useState<boolean>(false);
  const [isItemsExpanded, setIsItemsExpanded] = useState<boolean>(false);
  const [particles, setParticles] = useState<{ id: number; tx: string; ty: string; color: string }[]>([]);

  // Phone Verification Modal
  const [isPhoneVerified, setIsPhoneVerified] = useState(true);
  const [isPhoneModalOpen, setIsPhoneModalOpen] = useState(false);
  const [phoneOtp, setPhoneOtp] = useState('');
  const [isSendingPhoneOtp, setIsSendingPhoneOtp] = useState(false);
  const [isVerifyingPhoneOtp, setIsVerifyingPhoneOtp] = useState(false);
  const [phoneOtpError, setPhoneOtpError] = useState<string | null>(null);

  // Title effect
  useEffect(() => {
    document.title = placedOrder
      ? `Order ${placedOrder.orderNumber || ''} Placed! | KickAt`
      : 'Checkout - Secure Payment | KickAt';
  }, [placedOrder]);

  // Prepopulate user details when user profile is loaded
  useEffect(() => {
    if (user) {
      if (user.phone) setPhone(user.phone);
      if (user.email) setEmail(user.email);
      if (user.name) setFullName(user.name);
      if (typeof user.isPhoneVerified === 'boolean') {
        setIsPhoneVerified(user.isPhoneVerified);
      }
    }
  }, [user]);

  const isBuyNowSession = Boolean(
    checkoutData?.isBuyNow || (isBuyNowParam && buyNowProductId)
  );

  const buyNowItemForDisplay = useMemo(() => {
    if (!checkoutData?.buyNowItem) return null;
    const b = checkoutData.buyNowItem;
    return {
      id: b.variantId || b.productId,
      productId: b.productId,
      variantId: b.variantId || null,
      quantity: b.quantity,
      product: {
        id: b.productId,
        name: b.title,
        price: b.originalPrice || b.price,
        discountPrice: b.price,
        images: b.image ? [b.image] : [],
        imageUrl: b.image || undefined,
      },
      variant: b.variantName
        ? {
            id: b.variantId || undefined,
            name: b.variantName,
            price: b.originalPrice || b.price,
            discountPrice: b.price,
            images: b.image ? [b.image] : [],
            imageUrl: b.image || undefined,
          }
        : undefined,
    } as any;
  }, [checkoutData?.buyNowItem]);

  const activeItems = useMemo(() => {
    if (isBuyNowSession && buyNowItemForDisplay) {
      return [buyNowItemForDisplay];
    }
    return cartItems || [];
  }, [isBuyNowSession, buyNowItemForDisplay, cartItems]);

  const fetchCheckout = useCallback(
    () =>
      checkoutService.getCheckout(
        isBuyNowParam && buyNowProductId
          ? {
              buyNowProductId,
              buyNowVariantId,
              buyNowQuantity: buyNowQty,
            }
          : undefined,
      ),
    [isBuyNowParam, buyNowProductId, buyNowVariantId, buyNowQty],
  );

  // 1. Load Checkout Session
  const loadCheckoutSession = useCallback(async () => {
    if (!isAuthenticated && !authLoading) {
      setIsCheckoutLoading(false);
      return;
    }

    try {
      setIsCheckoutLoading(true);
      setCheckoutError(null);
      const res = await fetchCheckout();
      setCheckoutData(res);

      const addrs = res.addresses || [];
      setSavedAddresses(addrs);

      if (addrs.length > 0) {
        setIsAddingNewAddress(false);
        const defaultAddr = addrs.find((a) => a.isDefault) || addrs[0];
        setSelectedAddressId(defaultAddr.id);
      } else {
        setIsAddingNewAddress(true);
      }
    } catch (err: any) {
      console.error('[Checkout] Failed to load checkout session:', err);
      setCheckoutError(getUserFriendlyErrorMessage(err, 'Failed to load checkout details'));
    } finally {
      setIsCheckoutLoading(false);
    }
  }, [isAuthenticated, authLoading, fetchCheckout]);

  useEffect(() => {
    if (!authLoading) {
      loadCheckoutSession();
    }
  }, [authLoading, loadCheckoutSession]);

  // 2. Validate Address & Fetch Eligible Payment Methods in parallel
  const lastValidationKeyRef = useRef<string | null>(null);
  const validationSeqRef = useRef(0);

  const validateAndFetchMethods = useCallback(
    async (addressId: string, grandTotal?: number, pincodeOverride?: string) => {
      if (!addressId) return;

      const currentAddress = savedAddresses.find((a) => a.id === addressId);
      const pincode = pincodeOverride || currentAddress?.pincode || '';
      const totalAmount = grandTotal || checkoutData?.summary?.grandTotal || 1;
      const requestKey = `${addressId}:${pincode}:${totalAmount}`;

      if (lastValidationKeyRef.current === requestKey) {
        return;
      }

      lastValidationKeyRef.current = requestKey;
      const seq = ++validationSeqRef.current;

      setIsValidatingAddress(true);
      setAddressValidationError(null);
      if (pincode) {
        setIsLoadingPaymentMethods(true);
        setPaymentMethodError(null);
      }

      try {
        const [valOutcome, pmOutcome] = await Promise.allSettled([
          checkoutService.validateAddress(addressId),
          pincode ? checkoutService.getPaymentMethods(totalAmount, pincode) : Promise.resolve(null),
        ]);

        // Discard stale responses if a newer validation started
        if (seq !== validationSeqRef.current) return;

        if (valOutcome.status === 'rejected') {
          throw valOutcome.reason;
        }

        const valRes = valOutcome.value;
        setAddressValidation(valRes);

        if (!valRes.serviceable) {
          setAddressValidationError(getUserFriendlyErrorMessage(valRes.message, 'Pincode is currently not serviceable'));
          setPaymentMethods([]);
          return;
        }

        if (pincode && pmOutcome.status === 'fulfilled' && pmOutcome.value) {
          const pmRes = pmOutcome.value;
          if (pmRes.methods && Array.isArray(pmRes.methods)) {
            setPaymentMethods(pmRes.methods);
            const firstAvailable = pmRes.methods.find((m) => m.available);
            if (firstAvailable) {
              setSelectedPaymentMethod(firstAvailable.type);
            }
          }
        } else if (pincode && pmOutcome.status === 'rejected') {
          console.error('[Checkout] Failed to fetch payment methods:', pmOutcome.reason);
          setPaymentMethodError(getUserFriendlyErrorMessage(pmOutcome.reason, 'Could not fetch payment methods'));
        }
      } catch (err: any) {
        if (seq !== validationSeqRef.current) return;
        lastValidationKeyRef.current = null;
        console.error('[Checkout] Address validation failed:', err);
        setAddressValidationError(getUserFriendlyErrorMessage(err, 'Address validation failed. Please check pincode.'));
        setAddressValidation(null);
      } finally {
        if (seq === validationSeqRef.current) {
          setIsValidatingAddress(false);
          setIsLoadingPaymentMethods(false);
        }
      }
    },
    [savedAddresses, checkoutData?.summary?.grandTotal]
  );

  // Trigger validation whenever selectedAddressId changes
  useEffect(() => {
    if (selectedAddressId && savedAddresses.length > 0) {
      validateAndFetchMethods(selectedAddressId, checkoutData?.summary?.grandTotal);
    }
  }, [selectedAddressId, savedAddresses, validateAndFetchMethods, checkoutData?.summary?.grandTotal]);

  // Seed KickCoins quote from checkout session and refresh when totals change
  useEffect(() => {
    if (checkoutData?.kickcoins) {
      setKickCoinsQuote(checkoutData.kickcoins);
    }
  }, [checkoutData?.kickcoins]);

  useEffect(() => {
    if (!checkoutData?.summary?.subtotal) return;
    let active = true;
    const savedCode = getSavedCouponCode();
    const skipAuto = !savedCode && isAutoCouponDismissed();
    const baseSubtotal = checkoutData.summary.subtotal;
    const baseGrandBeforeCoupon =
      checkoutData.summary.grandTotal +
      (checkoutData.summary.couponDiscount ?? 0) +
      (selectedPaymentMethod === 'COD' ? (checkoutData.summary.codFee ?? 0) : 0);

    void couponsService
      .evaluate({
        code: savedCode || undefined,
        orderAmount: baseSubtotal,
        grandTotalBeforeCoupon: baseGrandBeforeCoupon,
        skipAutoApply: skipAuto,
      })
      .then((res) => {
        if (!active) return;
        const nextKey = res.applied ? `${res.applied.code}:${res.applied.discountPaise}` : null;
        if (lastCouponKeyRef.current && lastCouponKeyRef.current !== nextKey) {
          if (!res.applied && savedCode) {
            setCouponNotice(res.error || `Coupon ${savedCode} no longer applies after your cart changed.`);
            setSavedCouponCode(null);
          } else if (res.applied) {
            setCouponNotice(`Total updated — ${res.applied.code} saves Rs ${formatRsAmount(res.applied.discountRupees)}.`);
          }
        }
        lastCouponKeyRef.current = nextKey;
        setAppliedCoupon(res.applied);
        setCouponAutoApplied(Boolean(res.autoApplied));
        setCouponError(res.applied ? null : (savedCode ? res.error : null));
        if (res.applied) {
          setUseKickCoins(false);
          if (typeof window !== 'undefined') sessionStorage.setItem('kickcoins_apply', '0');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [checkoutData?.summary?.subtotal, checkoutData?.summary?.grandTotal, checkoutData?.summary?.couponDiscount, checkoutData?.summary?.codFee, selectedPaymentMethod]);

  useEffect(() => {
    if (!checkoutData?.summary?.subtotal) return;
    let active = true;
    const couponDisc = appliedCoupon?.discountRupees ?? 0;
    const netOrderAmount = Math.max(0, checkoutData.summary.subtotal - couponDisc);
    const baseGrandBeforeCoupon =
      checkoutData.summary.grandTotal + (checkoutData.summary.couponDiscount ?? 0);
    const estGrandBeforeCoins =
      Math.max(1, baseGrandBeforeCoupon - couponDisc) +
      (selectedPaymentMethod === 'COD' ? (checkoutData.summary.codFee ?? 0) : 0);

    void kickcoinsService
      .getQuote({
        orderAmount: netOrderAmount,
        grandTotalBeforeCoins: estGrandBeforeCoins,
        hasActiveCoupon: Boolean(appliedCoupon),
      })
      .then((q) => {
        if (active) setKickCoinsQuote(q);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [checkoutData?.summary?.subtotal, checkoutData?.summary?.grandTotal, checkoutData?.summary?.couponDiscount, checkoutData?.summary?.codFee, selectedPaymentMethod, appliedCoupon]);

  const handleApplyCouponCode = async (code: string) => {
    if (!checkoutData?.summary) return { ok: false, error: 'Checkout is still loading.' };
    setCouponNotice(null);
    const baseGrandBeforeCoupon =
      checkoutData.summary.grandTotal +
      (checkoutData.summary.couponDiscount ?? 0) +
      (selectedPaymentMethod === 'COD' ? (checkoutData.summary.codFee ?? 0) : 0);
    try {
      const res = await couponsService.evaluate({
        code,
        orderAmount: checkoutData.summary.subtotal,
        grandTotalBeforeCoupon: baseGrandBeforeCoupon,
      });
      if (res.applied) {
        setAppliedCoupon(res.applied);
        setCouponAutoApplied(false);
        setCouponError(null);
        setSavedCouponCode(res.applied.code);
        lastCouponKeyRef.current = `${res.applied.code}:${res.applied.discountPaise}`;
        setUseKickCoins(false);
        if (typeof window !== 'undefined') sessionStorage.setItem('kickcoins_apply', '0');
        return { ok: true, coupon: res.applied };
      }
      setCouponError(res.error || 'This coupon cannot be applied.');
      return { ok: false, error: res.error || 'This coupon cannot be applied.' };
    } catch {
      return { ok: false, error: 'Could not check this coupon right now. Please try again.' };
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponAutoApplied(false);
    setCouponError(null);
    setCouponNotice(null);
    lastCouponKeyRef.current = null;
    setAutoCouponDismissed(true);
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('kickcoins_apply') === '1') {
      setUseKickCoins(true);
    }
  }, []);

  // Add and Save New Address
  const handleSaveNewAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone || phone.replace(/\D/g, '').length !== 10) {
      alert('Please enter a valid 10-digit mobile number');
      return;
    }
    if (!zipCode || !/^\d{6}$/.test(zipCode.trim())) {
      alert('Please enter a valid 6-digit pincode');
      return;
    }
    if (!buildingStreet || !city || !stateName) {
      alert('Please fill in all required address fields');
      return;
    }

    setIsSavingNewAddress(true);
    setAddressValidationError(null);

    try {
      const newAddressDto: CreateAddressDto = {
        houseFlat: houseFlat || undefined,
        buildingStreet: buildingStreet,
        city: city,
        state: stateName,
        pincode: zipCode.trim(),
        landmark: landmark || undefined,
        type: 'HOME',
        isDefault: savedAddresses.length === 0,
      };

      const savedRes: any = await profileService.addAddress(newAddressDto);
      const createdAddress: CheckoutAddress =
        savedRes?.address || {
          id: savedRes?.id || generateUUID(),
          ...newAddressDto,
          fullName: fullName || user?.name || 'Customer',
          phone: phone || user?.phone || '',
        };

      const updatedAddresses = [...savedAddresses, createdAddress];
      setSavedAddresses(updatedAddresses);
      setSelectedAddressId(createdAddress.id);
      setIsAddingNewAddress(false);

      // Validate newly added address
      await validateAndFetchMethods(
        createdAddress.id,
        checkoutData?.summary?.grandTotal,
        createdAddress.pincode,
      );
    } catch (err: any) {
      console.error('[Checkout] Failed to save address:', err);
      setAddressValidationError(getUserFriendlyErrorMessage(err, 'Failed to save address. Please try again.'));
    } finally {
      setIsSavingNewAddress(false);
    }
  };

  // Phone OTP Verification Handlers
  const handleSendCheckoutPhoneOtp = async () => {
    if (!phone) {
      alert('Please enter a phone number first.');
      return;
    }
    setPhoneOtpError(null);
    setIsSendingPhoneOtp(true);
    setIsPhoneModalOpen(true);
    try {
      await authService.sendUserMobileVerification(phone);
    } catch (err: any) {
      setPhoneOtpError(getUserFriendlyErrorMessage(err, 'Failed to send OTP. Please try again.'));
    } finally {
      setIsSendingPhoneOtp(false);
    }
  };

  const handleVerifyCheckoutPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneOtp || phoneOtp.trim().length !== 6) {
      setPhoneOtpError('Please enter a 6-digit OTP code');
      return;
    }
    setIsVerifyingPhoneOtp(true);
    setPhoneOtpError(null);
    try {
      await authService.verifyUserMobile(phoneOtp.trim(), phone);
      setIsPhoneVerified(true);
      setIsPhoneModalOpen(false);
      setPhoneOtp('');
    } catch (err: any) {
      setPhoneOtpError(getUserFriendlyErrorMessage(err, 'Invalid OTP. Please try again.'));
    } finally {
      setIsVerifyingPhoneOtp(false);
    }
  };

  // Step 1 Validation Check
  const validateStep1 = () => {
    if (isAddingNewAddress) {
      const validPhone = phone.replace(/\D/g, '').length === 10;
      const validZip = /^\d{6}$/.test(zipCode.trim());
      const hasStreet = buildingStreet.trim().length > 0;
      const hasCity = city.trim().length > 0;
      const hasState = stateName.trim().length > 0;
      return validPhone && validZip && hasStreet && hasCity && hasState;
    }
    return Boolean(selectedAddressId && addressValidation?.serviceable);
  };

  // Proceed to Step 2
  const handleProceedToPayment = () => {
    if (isAddingNewAddress) {
      alert('Please save your address before proceeding.');
      return;
    }

    if (!selectedAddressId) {
      alert('Please select a delivery address.');
      return;
    }

    if (addressValidationError || (addressValidation && !addressValidation.serviceable)) {
      alert('Selected address is not serviceable. Please choose another address.');
      return;
    }

    setCurrentStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Step 2 Form Validation
  const validatePlaceOrderForm = () => {
    if (!isAuthenticated) {
      alert('Please login to complete your order.');
      return false;
    }
    if (!selectedAddressId) {
      alert('Please select a valid delivery address.');
      return false;
    }
    if (addressValidation && !addressValidation.serviceable) {
      alert('Selected address is not serviceable.');
      return false;
    }
    if (!selectedPaymentMethod) {
      alert('Please select a payment method.');
      return false;
    }
    return true;
  };

  // Place Order Action (Async handler triggered by AnimatedOrderButton)
  const handleTriggerOrder = async (): Promise<boolean> => {
    if (!validatePlaceOrderForm()) {
      return false;
    }

    if (isSubmittingOrder) {
      return false;
    }

    setIsSubmittingOrder(true);
    setOrderError(null);

    const idempotencyKey = idempotencyKeyRef.current;

    try {
      // The order gets today's prices, which can differ from the total on this page. An order
      // that already waits for its payment keeps its price.
      if (!pendingOrderId) {
        const latest = await fetchCheckout();
        const shownSubtotal = checkoutData?.summary?.subtotal;
        const shownDelivery = checkoutData?.summary?.deliveryFee;
        const shownExtra = checkoutData?.summary?.extraFeeAmount ?? 0;
        const changedBase =
          (shownSubtotal !== undefined && latest.summary.subtotal !== shownSubtotal) ||
          (shownDelivery !== undefined && latest.summary.deliveryFee !== shownDelivery) ||
          ((latest.summary.extraFeeAmount ?? 0) !== shownExtra);
        if (changedBase) {
          setCheckoutData(latest);
          void refreshCart();
          setOrderError(
            'Your cart prices or delivery fees were updated. Please review the new total and place your order again.',
          );
          return false;
        }
      }

      const cleanUpiId = selectedPaymentMethod === 'UPI' ? (upiId.trim() || 'qr@razorpay') : undefined;
      const savedCoupon = getSavedCouponCode();
      const skipAutoApply = !appliedCoupon && !savedCoupon && isAutoCouponDismissed();

      const orderPayload: PlaceOrderDto = {
        addressId: selectedAddressId,
        paymentMethod: selectedPaymentMethod,
        deliveryInstructions: deliveryInstructions.trim() || undefined,
        upiId: cleanUpiId,
        couponCode: appliedCoupon?.code || undefined,
        skipAutoApply,
        hasActiveCoupon: Boolean(appliedCoupon),
        useKickCoins: Boolean(!appliedCoupon && useKickCoins && kickCoinsQuote?.eligible),
        ...(isBuyNowSession && (checkoutData?.buyNowItem?.productId || buyNowProductId)
          ? {
              buyNowItem: {
                productId: (checkoutData?.buyNowItem?.productId || buyNowProductId)!,
                variantId: checkoutData?.buyNowItem?.variantId || buyNowVariantId || undefined,
                quantity: checkoutData?.buyNowItem?.quantity || buyNowQty || 1,
              },
            }
          : {}),
      };

      if (selectedPaymentMethod === 'COD') {
        setPaymentStatusText('Placing Cash on Delivery order...');
        const res = await checkoutService.placeOrder(orderPayload, idempotencyKey);
        try {
          await paymentService.confirmCod({ orderId: res.orderId }, idempotencyKey);
        } catch (codErr) {
          console.warn('[Checkout] COD confirmation note:', codErr);
        }
        setFinalOrderedItems([...(activeItems || [])]);
        setFinalSummary(checkoutData?.summary);
        setPlacedOrder(res);
        clearCheckoutCouponState();
        dispatchKickCoinsUpdated();
        if (res.scratchCard && res.scratchCard.status === 'UNSCRATCHED') {
          setSuccessScratchCard(res.scratchCard);
          setTimeout(() => setShowScratchModal(true), 1000);
        }
        if (!isBuyNowSession) {
          void refreshCart();
        }
        return true;
      }

      // Online Gateway Payment Flow (Razorpay / UPI / Card / Netbanking / Wallet)
      const methodLower = (
        selectedPaymentMethod === 'CARD'
          ? 'card'
          : selectedPaymentMethod === 'NETBANKING'
          ? 'netbanking'
          : selectedPaymentMethod === 'WALLET'
          ? 'wallet'
          : 'upi'
      ) as PaymentMethodType;

      let activeOrderId = pendingOrderId;
      let activeOrderNumber = pendingOrderNumber;
      let activeOrderRes: PlaceOrderResponse | null = null;
      // The backend creates the order hidden (PENDING) and hands back the
      // Razorpay order in the same response. Nothing about this order is
      // visible to the customer until the payment is verified server-side.
      let paymentRes: any = null;

      if (!activeOrderId) {
        setPaymentFlowState('creating_order');
        setPaymentStatusText('Creating secure order...');
        const orderRes = await checkoutService.placeOrder(orderPayload, idempotencyKey);
        activeOrderId = orderRes.orderId;
        activeOrderNumber = orderRes.orderNumber;
        activeOrderRes = orderRes;
        paymentRes = orderRes.payment ?? null;
        setPendingOrderId(orderRes.orderId);
        setPendingOrderNumber(orderRes.orderNumber);
      }

      setPaymentStatusText('Initializing Razorpay gateway...');

      // Fallback for a backend that did not (or could not) prepare the
      // gateway order inline, and for "try again" on an existing pending order.
      if (!paymentRes?.razorpayOrderId) {
        try {
          paymentRes = await paymentService.createPaymentOrder(
            {
              orderId: activeOrderId,
              paymentMethod: methodLower,
              upiId: cleanUpiId,
            },
            generateUUID()
          );
        } catch (createErr: any) {
          console.warn('[Checkout] createPaymentOrder note, falling back to retryPayment:', createErr);
          paymentRes = await paymentService.retryPayment(
            {
              orderId: activeOrderId,
              paymentMethod: methodLower,
              upiId: cleanUpiId,
            },
            generateUUID()
          );
        }
      }

      if (!paymentRes || (!paymentRes.razorpayOrderId && !paymentRes.key)) {
        throw new Error(getUserFriendlyErrorMessage(paymentRes?.message, 'We could not start your payment. Please try again.'));
      }

      setPaymentStatusText('Loading Razorpay payment window...');
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !window.Razorpay) {
        throw new Error('Could not open the payment window. Please check your internet and try again.');
      }

      setPaymentFlowState('gateway_open');
      setPaymentStatusText('Payment window open. Please complete payment...');

      return new Promise<boolean>((resolve) => {
        const options: RazorpayOptions = {
          key: paymentRes.key!,
          amount: Math.round((paymentRes.amount || checkoutData?.summary?.grandTotal || 0) * 100),
          currency: paymentRes.currency || 'INR',
          name: 'KickAt',
          description: `Order #${activeOrderNumber || activeOrderId}`,
          order_id: paymentRes.razorpayOrderId!,
          prefill: {
            name: fullName || user?.name || undefined,
            email: email || user?.email || undefined,
            contact: phone || user?.phone || undefined,
            vpa: cleanUpiId,
          },
          theme: {
            color: '#F99205',
          },
          handler: async (rzpRes) => {
            setPaymentFlowState('verifying');
            setPaymentStatusText('Verifying payment with server...');
            try {
              const verifyRes = await paymentService.verifyPayment({
                orderId: activeOrderId!,
                razorpayOrderId: rzpRes.razorpay_order_id,
                razorpayPaymentId: rzpRes.razorpay_payment_id,
                signature: rzpRes.razorpay_signature,
              });

              if (verifyRes.success) {
                setPaymentFlowState('success');
                setOrderError(null);
                setFinalOrderedItems([...(activeItems || [])]);
                setFinalSummary(checkoutData?.summary);
                // The backend has now promoted the order to PLACED; the
                // place-order response still carried the hidden PENDING
                // status, so it is overridden here.
                setPlacedOrder({
                  ...(activeOrderRes || {}),
                  success: true,
                  message: 'Order placed successfully',
                  orderId: activeOrderId!,
                  orderNumber: activeOrderNumber || `ORD-${activeOrderId}`,
                  status: 'PLACED',
                  grandTotal:
                    activeOrderRes?.grandTotal ||
                    paymentRes.amount ||
                    checkoutData?.summary?.grandTotal ||
                    0,
                  requiresPayment: false,
                  payment: null,
                });
                clearCheckoutCouponState();
                // Cart is cleared server-side only on payment confirmation if standard cart checkout.
                dispatchKickCoinsUpdated();
                void kickcoinsService.getCards().then((cards) => {
                  const orderCard = cards.find((c) => c.orderId === activeOrderId && c.status === 'UNSCRATCHED');
                  if (orderCard) {
                    setSuccessScratchCard(orderCard);
                    setTimeout(() => setShowScratchModal(true), 1000);
                  }
                }).catch(() => {});
                if (!isBuyNowSession) {
                  void refreshCart();
                }
                setPendingOrderId(null);
                setPendingOrderNumber(null);
                resolve(true);
              } else {
                setPaymentFlowState('failed');
                setOrderError('Payment verification failed. Please retry.');
                resolve(false);
              }
            } catch (verifyErr: any) {
              console.error('[Checkout] Verification failed:', verifyErr);
              setPaymentFlowState('failed');
              setOrderError(getUserFriendlyErrorMessage(verifyErr, 'Payment verification failed.'));
              resolve(false);
            }
          },
          modal: {
            // Razorpay cancelled / "Yes, exit" / modal closed. No order is
            // created or shown: the backend order stays hidden and unpaid, no
            // stock is taken and no shipment exists. The customer stays on
            // checkout with an inline retry.
            ondismiss: () => {
              setPaymentFlowState((current) => {
                if (current === 'verifying' || current === 'success') return current;
                setOrderError('Payment cancelled — your order was not placed. You can try again.');
                return 'cancelled';
              });
              setCancelModalReason('The payment window was closed before completing the transaction.');
              setIsCancelModalOpen(true);
              resolve(false);
            },
          },
        };

        const rzp = new window.Razorpay!(options);
        rzp.on('payment.failed', function (resp: any) {
          console.error('[Razorpay] Payment failed event:', resp.error);
          const reason = getUserFriendlyErrorMessage(resp.error?.description, 'Payment was declined or cancelled');
          setPaymentFlowState('failed');
          setOrderError(`Payment incomplete — your order was not placed (${reason}). Please try again.`);
          setCancelModalReason(reason);
          setIsCancelModalOpen(true);
          resolve(false);
        });
        rzp.open();
      });
    } catch (err: any) {
      console.error('[Checkout] Place order / payment failed:', err);
      const msg = getUserFriendlyErrorMessage(err, 'Failed to initialize payment. Please try again.');
      setPaymentFlowState('failed');
      setOrderError(msg);
      idempotencyKeyRef.current = generateUUID();
      return false;
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  /**
   * "Try again" after a cancelled or failed Razorpay attempt. Re-opens the
   * gateway for the same hidden pending order (pendingOrderId), so no second
   * order is created.
   */
  const handleModalRetryPayment = async () => {
    setIsCancelModalOpen(false);
    await handleRetryPayment();
  };

  const handleModalChangeMethod = () => {
    setIsCancelModalOpen(false);
    const paymentSection = document.getElementById('payment-methods-section');
    if (paymentSection) {
      paymentSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleRetryPayment = async () => {
    if (isSubmittingOrder) return;
    setOrderError(null);
    setPaymentFlowState('idle');
    await handleTriggerOrder();
  };

  // Completion Animation trigger
  const handleAnimatedComplete = () => {
    setParticles(
      Array.from({ length: 60 }).map((_, i) => {
        const angle = i * 6 * (Math.PI / 180);
        const velocity = 80 + Math.random() * 120;
        const tx = Math.cos(angle) * velocity;
        const ty = Math.sin(angle) * velocity;
        const colors = ['#F99205', '#10B981', '#F59E0B', '#3B82F6', '#EC4899', '#8B5CF6', '#F43F5E'];
        return { id: i, tx: `${tx}px`, ty: `${ty}px`, color: colors[i % colors.length] };
      })
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ----------------------------------------------------
  // RENDER: Unauthenticated State
  // ----------------------------------------------------
  if (!authLoading && !isAuthenticated) {
    return (
      <div className={styles.pageBg}>
        <main className={styles.container}>
          <div style={{ maxWidth: '600px', margin: '4rem auto', textAlign: 'center', background: '#fff', padding: '3rem 2rem', borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }}>
            <Lock size={48} color="#F99205" style={{ margin: '0 auto 1.5rem auto' }} />
            <h2 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.75rem', color: '#1A1816' }}>
              Please Log In to Checkout
            </h2>
            <p style={{ color: '#666', marginBottom: '2rem', lineHeight: 1.6 }}>
              You need to be logged in with your KickAt account to select delivery addresses, review cart totals, and place orders securely.
            </p>
            <Link
              href="/login?redirect=/checkout"
              className={styles.nextStepBtnAlt}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', margin: '0 auto' }}
            >
              Sign In to Continue <ArrowRight size={18} style={{ marginLeft: 8 }} />
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDER: Loading Skeleton
  // ----------------------------------------------------
  if (authLoading || isCheckoutLoading) {
    return (
      <div className={styles.pageBg}>
        <main className={styles.container}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', gap: '1rem' }}>
            <Loader2 size={40} className="animate-spin" color="#F99205" style={{ animation: 'spin 1s linear infinite' }} />
            <p style={{ color: '#666', fontSize: '1.1rem', fontWeight: 500 }}>
              Loading checkout & calculating live totals...
            </p>
          </div>
        </main>
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDER: Empty Cart / Session
  // ----------------------------------------------------
  const hasNoItems =
    (!checkoutData && !cartLoading) ||
    (checkoutData?.summary?.itemCount === 0 && (!activeItems || activeItems.length === 0));

  if (hasNoItems && !placedOrder) {
    return (
      <div className={styles.pageBg}>
        <main className={styles.container}>
          <div style={{ maxWidth: '540px', margin: '4rem auto', textAlign: 'center', background: '#fff', padding: '3.5rem 2rem', borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }}>
            <ShoppingBag size={52} color="#F99205" style={{ margin: '0 auto 1.5rem auto' }} />
            <h2 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.75rem', color: '#1A1816' }}>
              {isBuyNowSession ? 'No Product Selected' : 'Your Cart is Empty'}
            </h2>
            <p style={{ color: '#666', marginBottom: '2rem', lineHeight: 1.6 }}>
              {isBuyNowSession
                ? 'The product you are trying to buy is not available or has expired. Please select a product from our catalog.'
                : 'There are currently no items ready for checkout. Explore our premium pet catalog and add your favorites!'}
            </p>
            <Link
              href="/shop"
              className={styles.nextStepBtnAlt}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', margin: '0 auto' }}
            >
              <ShoppingBag size={18} style={{ marginRight: 8 }} /> Explore Products
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDER: Order Placed Success View (Master Branded Receipt UI)
  // ----------------------------------------------------
  if (placedOrder) {
    const isCod = selectedPaymentMethod === 'COD';
    const selectedAddr = savedAddresses.find((a) => a.id === selectedAddressId) || savedAddresses[0];
    const orderDateStr = new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    const summarySource = finalSummary || checkoutData?.summary;
    const itemsSource = finalOrderedItems.length > 0 ? finalOrderedItems : (activeItems || []);
    const receiptSubtotal = summarySource?.subtotal ?? (itemsSource.reduce((acc: number, item: any) => {
      const vipP = user?.isVip ? (item.variant?.vipPrice ?? item.product?.vipPrice) : null;
      const p = item.unitPrice ?? (vipP && vipP > 0 ? vipP : (item.variant?.discountPrice ?? item.variant?.price ?? item.product?.discountPrice ?? item.product?.price ?? 0));
      return acc + (p * item.quantity);
    }, 0));
    const receiptDeliveryFee = summarySource?.deliveryFee ?? 0;
    const receiptGstAmount = summarySource?.gstAmount ?? 0;
    const receiptGstPercentage = summarySource?.gstPercentage ?? publicSettings?.tax?.gstPercentage;
    const receiptCodFee = isCod ? (summarySource?.codFee ?? 0) : 0;
    const receiptExtraFeeName = summarySource?.extraFeeName;
    const receiptExtraFeeAmount = summarySource?.extraFeeAmount ?? 0;
    const receiptGrandTotal = summarySource?.grandTotal ?? (placedOrder.grandTotal || (receiptSubtotal + receiptDeliveryFee + receiptCodFee + receiptExtraFeeAmount));
    const receiptHasExclusiveGst =
      receiptGstAmount > 0 &&
      receiptGrandTotal >
        receiptSubtotal +
          receiptDeliveryFee +
          receiptCodFee +
          receiptExtraFeeAmount -
          Number(placedOrder.couponDiscount || 0) -
          Number((placedOrder as any).coinDiscount || 0) +
          0.5;

    const handleCopyOrderNumber = (text: string) => {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text);
        setCopiedOrderNumber(true);
        setTimeout(() => setCopiedOrderNumber(false), 2000);
      }
    };

    const handleDownloadInvoicePdf = async () => {
      if (!placedOrder) return;
      setIsDownloadingPdf(true);
      try {
        const orderIdentifier = placedOrder.orderId || placedOrder.orderNumber;
        if (orderIdentifier) {
          await orderService.downloadInvoicePdf(orderIdentifier, placedOrder.orderNumber);
        } else {
          window.print();
        }
      } catch (err) {
        console.warn('PDF download fallback to print:', err);
        window.print();
      } finally {
        setIsDownloadingPdf(false);
      }
    };

    return (
      <main className={styles.container}>
        <div className={styles.successWrapper}>
          <div className={styles.confettiContainer}>
            {particles.map((p) => (
              <div
                key={p.id}
                className={styles.particle}
                style={{
                  backgroundColor: p.color,
                  '--tx': p.tx,
                  '--ty': p.ty,
                } as React.CSSProperties}
              />
            ))}
          </div>

          {/* Celebration Badge */}
          <div className={styles.successIconBadgeWrapper}>
            <div className={styles.successAuraRing} />
            <div className={`${styles.orbitItem} ${styles.pawTopRight}`}>
              <PawPrint size={24} fill="#F99205" color="#F99205" />
            </div>
            <div className={`${styles.orbitItem} ${styles.pawBottomLeft}`}>
              <PawPrint size={22} fill="#F99205" color="#F99205" />
            </div>
            <div className={`${styles.orbitItem} ${styles.pawTopLeft}`}>
              <Sparkles size={20} color="#F99205" />
            </div>
            <div className={styles.successIconBadge}>
              <Check size={44} strokeWidth={3.5} color="#FFFFFF" className={styles.animatedCheck} />
            </div>
          </div>

          <h1 className={styles.successTitle}>
            {isCod ? 'Order Placed' : 'Order Confirmed'}{' '}
            <span className={styles.successTitleOrange}>Successfully!</span>
          </h1>
          <p className={styles.successSubtitle}>
            {isCod
              ? 'Thank you for shopping with KickAt! We are preparing your pet goodies for quick dispatch.'
              : 'Your payment was received and your order is confirmed for express fulfillment.'}
          </p>

          <div className={styles.confirmationPill}>
            <Mail size={16} color="#10B981" style={{ flexShrink: 0 }} />
            <span>
              Official receipt sent to{' '}
              <strong className={styles.pillEmail}>{email || user?.email || 'your registered email'}</strong>
            </span>
          </div>

          {/* MASTER BRANDED RECEIPT CARD */}
          <div className={styles.receiptContainer} id="printable-order-receipt">
            <div className={styles.receiptNotchLeft} />
            <div className={styles.receiptNotchRight} />

            {/* Receipt Brand Header */}
            <div className={styles.receiptHeader}>
              <div className={styles.receiptBrand}>
                <div className={styles.receiptLogoBadge}>
                  <PawPrint size={20} fill="#F99205" color="#F99205" />
                  <span className={styles.receiptBrandName}>KickAt</span>
                </div>
                <div className={styles.receiptTagline}>
                  <span>OFFICIAL ORDER RECEIPT & TAX INVOICE</span>
                  <span className={styles.receiptVerifiedBadge}>
                    <Check size={11} strokeWidth={3} /> VERIFIED ORDER
                  </span>
                </div>
              </div>
              <div className={isCod ? styles.receiptPaymentPillCod : styles.receiptPaymentPillPaid}>
                {isCod ? (
                  <>
                    <Truck size={14} /> Cash on Delivery
                  </>
                ) : (
                  <>
                    <Shield size={14} /> Online Prepaid (Verified)
                  </>
                )}
              </div>
            </div>

            {/* Receipt Order Meta Strip */}
            <div className={styles.receiptMetaStrip}>
              <div className={styles.receiptMetaItem}>
                <span className={styles.receiptMetaLabel}>ORDER NUMBER</span>
                <div className={styles.receiptOrderNumberRow}>
                  <span className={styles.receiptOrderNumberText}>#{placedOrder.orderNumber}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyOrderNumber(placedOrder.orderNumber)}
                    className={styles.receiptCopyBtn}
                    title="Copy Order ID"
                  >
                    {copiedOrderNumber ? (
                      <>
                        <CheckCheck size={13} color="#10B981" />
                        <span className={styles.copiedText}>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              <div className={styles.receiptMetaItem}>
                <span className={styles.receiptMetaLabel}>ORDER DATE & TIME</span>
                <span className={styles.receiptMetaValue}>
                  <Calendar size={13} /> {orderDateStr}
                </span>
              </div>
              <div className={`${styles.receiptMetaItem} ${styles.receiptMetaItemRight}`}>
                <span className={styles.receiptMetaLabel}>PAYMENT STATUS</span>
                <span className={isCod ? styles.statusPillCod : styles.statusPillPaid}>
                  {isCod ? 'Pay on Delivery' : 'Paid / Confirmed'}
                </span>
              </div>
            </div>

            {/* Live Progress Tracker */}
            <div className={styles.trackerContainer}>
              <div className={styles.trackerHeader}>
                <span className={styles.trackerLabel}>LIVE FULFILLMENT STATUS</span>
                <span className={styles.trackerStatusBadge}>
                  {placedOrder.status || 'Order Confirmed'}
                </span>
              </div>
              <div className={styles.trackerStepsRow}>
                <div className={`${styles.trackerStep} ${styles.trackerStepCompleted}`}>
                  <div className={styles.trackerDot}>
                    <Check size={12} strokeWidth={3} />
                  </div>
                  <span>Confirmed</span>
                </div>
                <div className={styles.trackerLineActive}></div>
                <div className={`${styles.trackerStep} ${styles.trackerStepCurrent}`}>
                  <div className={styles.trackerDotPulse}></div>
                  <span>Processing</span>
                </div>
                <div className={styles.trackerLine}></div>
                <div className={styles.trackerStep}>
                  <div className={styles.trackerDotOutline}></div>
                  <span>Shipped</span>
                </div>
                <div className={styles.trackerLine}></div>
                <div className={styles.trackerStep}>
                  <div className={styles.trackerDotOutline}></div>
                  <span>Delivered</span>
                </div>
              </div>
            </div>

            {/* Perforation Line */}
            <div className={styles.receiptPerforationLine} />

            {/* Purchased Items Table */}
            {itemsSource && itemsSource.length > 0 && (
              <div className={styles.receiptItemsSection}>
                <div className={styles.receiptItemsSectionHeader}>
                  <span>ITEM DESCRIPTION</span>
                  <span>QTY</span>
                  <span>AMOUNT</span>
                </div>
                <div className={styles.receiptItemsList}>
                  {itemsSource.map((item: any, idx: number) => {
                    const vipP = user?.isVip ? (item.variant?.vipPrice ?? item.product?.vipPrice) : null;
                    const price = item.unitPrice ?? (vipP && vipP > 0 ? vipP : (item.variant?.discountPrice ?? item.variant?.price ?? item.product?.discountPrice ?? item.product?.price ?? 0));
                    const totalPrice = price * item.quantity;
                    const itemImg = item.variant?.imageUrl || item.variant?.images?.[0] || item.product?.imageUrl || item.product?.images?.[0];
                    return (
                      <div key={item.id || idx} className={styles.receiptItemRow}>
                        <div className={styles.receiptItemInfo}>
                          <div className={styles.receiptItemThumb}>
                            <SafeImage
                              src={itemImg}
                              alt={item.product?.name || 'Product'}
                              fill
                              sizes="48px"
                              style={{ objectFit: 'cover' }}
                              productName={item.product?.name}
                            />
                          </div>
                          <div className={styles.receiptItemText}>
                            <div className={styles.receiptItemName}>{item.product?.name || 'Product Item'}</div>
                            {item.variant?.name && (
                              <div className={styles.receiptItemVariant}>{item.variant.name}</div>
                            )}
                          </div>
                        </div>
                        <div className={styles.receiptItemQty}>x{item.quantity}</div>
                        <div className={styles.receiptItemTotal}>
                          ₹{totalPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Price Financials Breakdown Grid */}
            <div className={styles.receiptFinancialsGrid}>
              <div className={styles.receiptFinancialRow}>
                <span className={styles.receiptFinancialLabel}>Items Subtotal</span>
                <span className={styles.receiptFinancialValue}>
                  ₹{(receiptSubtotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className={styles.receiptFinancialRow}>
                <span className={styles.receiptFinancialLabel}>Shipping & Delivery</span>
                <span className={receiptDeliveryFee === 0 ? styles.receiptFreeText : styles.receiptFinancialValue}>
                  {receiptDeliveryFee === 0 ? 'FREE' : `+₹${receiptDeliveryFee.toFixed(2)}`}
                </span>
              </div>
              {placedOrder.couponDiscount && placedOrder.couponDiscount > 0 && (
                <div className={styles.receiptFinancialRow}>
                  <span className={styles.receiptFinancialLabel} style={{ color: '#15803D', fontWeight: 700 }}>
                    Coupon {placedOrder.couponCode ? `(${placedOrder.couponCode})` : 'Discount'}
                  </span>
                  <span className={styles.receiptFinancialValue} style={{ color: '#15803D', fontWeight: 700 }}>
                    -Rs {formatRsAmount(placedOrder.couponDiscount)}
                  </span>
                </div>
              )}
              {receiptHasExclusiveGst && (
                <div className={styles.receiptFinancialRow}>
                  <span className={styles.receiptFinancialLabel}>
                    Tax / GST {receiptGstPercentage ? `(${receiptGstPercentage}%)` : ''}
                  </span>
                  <span className={styles.receiptFinancialValue}>
                    +₹{receiptGstAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}
              {isCod && receiptCodFee > 0 && (
                <div className={styles.receiptFinancialRow}>
                  <span className={styles.receiptFinancialLabel}>Cash on Delivery Surcharge</span>
                  <span className={styles.receiptFinancialValue}>+₹{receiptCodFee.toFixed(2)}</span>
                </div>
              )}
              {receiptExtraFeeAmount > 0 && (
                <div className={styles.receiptFinancialRow}>
                  <span className={styles.receiptFinancialLabel}>{receiptExtraFeeName || 'Special Handling Fee'}</span>
                  <span className={styles.receiptFinancialValue}>+₹{receiptExtraFeeAmount.toFixed(2)}</span>
                </div>
              )}

              {/* Grand Total Bar */}
              <div className={styles.receiptGrandTotalBar}>
                <div>
                  <div className={styles.receiptGrandTotalLabel}>TOTAL AMOUNT {isCod ? 'PAYABLE' : 'PAID'}</div>
                  <div className={styles.receiptTaxInclusiveNote}>All taxes & delivery charges included</div>
                </div>
                <div className={styles.receiptGrandTotalAmount}>
                  ₹{(placedOrder.grandTotal || receiptGrandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {/* Delivery Address Section */}
            <div className={styles.receiptAddressTile}>
              <div className={styles.receiptAddressIconCircle}>
                <MapPin size={18} color="#F99205" />
              </div>
              <div className={styles.receiptAddressDetails}>
                <div className={styles.receiptAddressHeading}>
                  DELIVERING TO: <strong>{selectedAddr?.fullName || user?.name || 'Customer'}</strong> ({selectedAddr?.phone || phone || user?.phone || 'Verified Phone'})
                </div>
                <div className={styles.receiptAddressText}>
                  {selectedAddr?.houseFlat || selectedAddr?.houseNumber ? `${selectedAddr?.houseFlat || selectedAddr?.houseNumber}, ` : ''}
                  {selectedAddr?.buildingStreet || selectedAddr?.street ? `${selectedAddr?.buildingStreet || selectedAddr?.street}, ` : ''}
                  {selectedAddr?.landmark ? `Near ${selectedAddr.landmark}, ` : ''}
                  {selectedAddr?.city || ''}, {selectedAddr?.state || ''} - <strong>{selectedAddr?.pincode || ''}</strong>
                </div>
              </div>
            </div>

            {/* Bottom Barcode / Security Stamp & Print CTA */}
            <div className={styles.receiptSecurityFooter}>
              <div className={styles.receiptBarcodeSimulation}>
                <div className={styles.barcodeBars} />
                <span className={styles.barcodeText}>KCKT-{placedOrder.orderNumber}-AUTH-OK</span>
              </div>
              <button
                type="button"
                onClick={handleDownloadInvoicePdf}
                disabled={isDownloadingPdf}
                className={styles.printReceiptBtn}
                title="Download Official Invoice PDF Bill"
              >
                {isDownloadingPdf ? (
                  <>
                    <Loader2 size={15} className="animate-spin" /> Generating PDF Bill...
                  </>
                ) : (
                  <>
                    <Download size={15} /> Download PDF Bill
                  </>
                )}
              </button>
            </div>

            {/* Print-Only Official Invoice Bill Footer */}
            <div className={styles.printOnlyFooter}>
              <p>This is an authentic computer-generated Tax Invoice / Cash Bill &bull; No signature required.</p>
              <p>KickAt Pet Care Essentials &bull; www.kickat.in</p>
            </div>
          </div>

          {/* Action CTAs */}
          <div className={styles.successCtaGroup}>
            <Link href={`/orders/${placedOrder.orderId || placedOrder.orderNumber}`} className={styles.primarySuccessBtn}>
              <Package size={20} /> View Order Details & Tracking <ArrowRight size={20} />
            </Link>
          </div>

          <div className={styles.successFooter}>
            <PawPrint
              size={15}
              fill="#F99205"
              color="#F99205"
              style={{ display: 'inline', verticalAlign: 'middle', marginRight: '6px' }}
            />
            Thanks for shopping with KickAt!<br />
            <span style={{ color: '#888', fontSize: '0.85rem' }}>Your pet&apos;s happiness is our priority.</span>
          </div>
        </div>
        <ScratchCardModal
          isOpen={showScratchModal && Boolean(successScratchCard)}
          card={successScratchCard}
          onClose={() => setShowScratchModal(false)}
          onScratched={(updated) => setSuccessScratchCard(updated)}
        />
      </main>
    );
  }

  // ----------------------------------------------------
  // RENDER: Active Checkout Flow (Steps 1 & 2)
  // ----------------------------------------------------
  const summary = checkoutData?.summary;
  const subtotal = summary?.subtotal ?? 0;
  const deliveryFee = summary?.deliveryFee ?? (publicDelivery ? (publicDelivery.deliveryFeeEnabled ? publicDelivery.deliveryFee : 0) : 0);
  const gstAmount = summary?.gstAmount ?? 0;
  const gstPercentage = summary?.gstPercentage ?? publicSettings?.tax?.gstPercentage;
  const codFee = summary?.codFee;
  const extraFeeAmount = summary?.extraFeeAmount ?? (publicDelivery?.extraFeeEnabled ? (publicDelivery.extraFeeAmount ?? 0) : 0);
  const extraFeeName = summary?.extraFeeName ?? publicDelivery?.extraFeeName;
  const currentMethodItem = paymentMethods.find((m) => m.type === selectedPaymentMethod);
  const isCodFeeActive = Boolean(publicPayment?.cod?.extraFeeEnabled);
  const rawCodFee = (summary?.codFee !== undefined && summary.codFee > 0)
    ? summary.codFee
    : isCodFeeActive
    ? (currentMethodItem?.extraFee ?? publicPayment?.cod?.extraFee ?? 0)
    : 0;
  const activeCodFee = (selectedPaymentMethod === 'COD' && rawCodFee > 0) ? rawCodFee : 0;
  // All catalog prices are strictly GST-inclusive; never add GST on top or show a GST row.
  const isTaxInclusive = true;
  const appliedCouponDiscount = appliedCoupon?.discountRupees ?? 0;
  const serverCouponDeduction = summary?.couponDiscount ?? 0;
  const effectiveDiscountedSubtotal = Math.max(0, subtotal - appliedCouponDiscount);
  const adjustedGstAmount =
    appliedCouponDiscount !== serverCouponDeduction && gstPercentage && gstPercentage > 0 && !isTaxInclusive
      ? Number(
          (
            ((effectiveDiscountedSubtotal + (summary?.gstAppliesToDelivery ? deliveryFee : 0)) *
              gstPercentage) /
            100
          ).toFixed(2),
        )
      : gstAmount;
  const taxForTotal = isTaxInclusive ? 0 : adjustedGstAmount;
  const grandTotal = summary?.grandTotal ?? 0;
  const baseGrandTotalNoCoupon =
    grandTotal > 0
      ? grandTotal + serverCouponDeduction + (isTaxInclusive ? 0 : adjustedGstAmount - gstAmount)
      : subtotal + deliveryFee + taxForTotal + extraFeeAmount;
  const effectiveGrandTotalBeforeCoins = Math.max(
    1,
    Number((baseGrandTotalNoCoupon - appliedCouponDiscount + activeCodFee).toFixed(2)),
  );
  const appliedCoinDiscount =
    !appliedCoupon && useKickCoins && kickCoinsQuote?.eligible ? kickCoinsQuote.discountRupees : 0;
  const effectiveGrandTotal = Math.max(1, Number((effectiveGrandTotalBeforeCoins - appliedCoinDiscount).toFixed(2)));
  const totalItemsCount = summary?.itemCount ?? activeItems?.reduce((acc, i) => acc + i.quantity, 0) ?? 0;

  const formatMoney = (val: number) =>
    val.toLocaleString('en-IN', {
      minimumFractionDigits: val % 1 !== 0 ? 2 : 0,
      maximumFractionDigits: 2,
    });

  // Real MRP & Discount on MRP calculation (works for both Buy Now and Cart checkout)
  const computedMrpTotal = (activeItems || []).reduce((acc, item) => {
    const vipP = user?.isVip ? (item.variant?.vipPrice ?? item.product?.vipPrice) : null;
    const unitSell =
      (item as any).unitPrice ??
      (vipP && vipP > 0
        ? vipP
        : item.variant
          ? (item.variant.discountPrice ?? item.variant.price)
          : (item.product?.discountPrice ?? item.product?.price ?? 0));
    const rawMrp = item.variant?.price ?? item.product?.price ?? unitSell;
    const unitMrp = Math.max(Number(rawMrp) || 0, Number(unitSell) || 0);
    return acc + unitMrp * (item.quantity || 1);
  }, 0);
  const totalMrp = Math.max(computedMrpTotal, subtotal);
  const discountOnMrp = Math.max(0, Number((totalMrp - subtotal).toFixed(2)));

  const displayedItems = isItemsExpanded ? (activeItems || []) : (activeItems || []).slice(0, 2);
  const hiddenItemsCount = Math.max(0, (activeItems || []).length - 2);

  const selectedAddr = savedAddresses.find((a) => a.id === selectedAddressId);

  return (
    <div className={styles.pageBg}>
      <main className={styles.container}>
        {/* Header Row */}
        <div className={styles.headerRow}>
          <div className={styles.checkoutHeader}>
            <h1 className={styles.title}>
              <Link
                href={isBuyNowSession ? '/shop' : '/cart'}
                className={styles.titleIcon}
                title={isBuyNowSession ? 'Back to Shop' : 'Back to Cart'}
              >
                <ChevronLeft size={24} />
              </Link>
              Secure Checkout
            </h1>
          </div>

          {/* Stepper Indicator */}
          <div className={styles.stepperContainer}>
            <div
              className={`${styles.stepItem} ${currentStep === 1 ? styles.active : ''}`}
              onClick={() => setCurrentStep(1)}
              style={{ cursor: 'pointer' }}
            >
              <div className={styles.stepIcon}>1</div>
              <span>Shipping & Delivery</span>
            </div>
            <div className={styles.stepDivider} />
            <div
              className={`${styles.stepItem} ${currentStep === 2 ? styles.active : ''}`}
              onClick={() => {
                if (validateStep1()) setCurrentStep(2);
              }}
              style={{ cursor: validateStep1() ? 'pointer' : 'not-allowed' }}
            >
              <div className={currentStep === 2 ? styles.stepIcon : styles.stepIconOutline}>2</div>
              <span>Payment & Review</span>
            </div>
          </div>
        </div>

        {/* Global Error Banner */}
        {orderError && (
          <div
            style={{
              background: '#FEE2E2',
              border: '1px solid #F87171',
              color: '#B91C1C',
              padding: '12px 16px',
              borderRadius: '8px',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '14px',
            }}
          >
            <AlertCircle size={18} />
            <span>{orderError}</span>
          </div>
        )}

        <div className={styles.checkoutLayout}>
          {/* Left Column: Multi-Step Forms */}
          <div className={styles.formSection}>
            <div className={styles.mainCard}>
              {/* Header Box */}
              <div className={styles.mainCardHeader}>
                <div className={styles.mainCardHeaderInner}>
                  <div className={styles.mainCardIcon}>
                    {currentStep === 1 ? <MapPin size={22} color="#ea580c" /> : <CreditCard size={22} color="#ea580c" />}
                  </div>
                  <div>
                    <h2 className={styles.mainCardTitle}>
                      {currentStep === 1 ? '1. Shipping Address' : '2. Payment Method'}
                    </h2>
                    <p className={styles.mainCardSubtitle}>
                      {currentStep === 1
                        ? 'Select or add your delivery address'
                        : 'Choose your preferred payment method'}
                    </p>
                  </div>
                </div>

                {currentStep === 2 && (
                  <button
                    type="button"
                    className={styles.editChangeBtn}
                    onClick={() => setCurrentStep(1)}
                  >
                    <Edit3 size={14} /> Change Address
                  </button>
                )}
              </div>

              {/* STEP 1: SHIPPING & ADDRESS */}
              {currentStep === 1 && (
                <div className={styles.stepBodyAlt}>
                  {savedAddresses.length > 0 && !isAddingNewAddress ? (
                    <div className={styles.savedAddressContainer}>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                          gap: '12px',
                          marginBottom: '1.5rem',
                        }}
                      >
                        {savedAddresses.map((addr) => {
                          const isSelected = addr.id === selectedAddressId;
                          return (
                            <div
                              key={addr.id}
                              onClick={() => setSelectedAddressId(addr.id)}
                              style={{
                                border: isSelected ? '2px solid #F99205' : '1px solid #E5E7EB',
                                backgroundColor: isSelected ? '#FFF8ED' : '#FAFAFA',
                                borderRadius: '12px',
                                padding: '14px',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                                position: 'relative',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                                <span
                                  style={{
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    color: '#F99205',
                                    background: '#FEEAD2',
                                    padding: '2px 8px',
                                    borderRadius: '4px',
                                  }}
                                >
                                  {addr.type || 'HOME'}
                                </span>
                                {addr.isDefault && (
                                  <span style={{ fontSize: '11px', color: '#10B981', fontWeight: 600 }}>Default</span>
                                )}
                              </div>
                              <div style={{ fontWeight: 600, fontSize: '14px', color: '#1F2937', marginBottom: '4px' }}>
                                {addr.fullName || user?.name || 'Customer'}
                              </div>
                              <div style={{ fontSize: '13px', color: '#4B5563', lineHeight: 1.4, marginBottom: '6px' }}>
                                {addr.houseFlat || addr.houseNumber ? `${addr.houseFlat || addr.houseNumber}, ` : ''}
                                {addr.buildingStreet || addr.street || ''}
                                <br />
                                {addr.city}, {addr.state} - <strong>{addr.pincode}</strong>
                              </div>
                              <div style={{ fontSize: '12px', color: '#6B7280' }}>
                                📞 {addr.phone || user?.phone || 'Phone on file'}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Address Serviceability Validation Feedback */}
                      {isValidatingAddress && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '13px',
                            color: '#6B7280',
                            padding: '10px 14px',
                            background: '#F3F4F6',
                            borderRadius: '8px',
                            marginBottom: '1rem',
                          }}
                        >
                          <Loader2 size={16} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
                          <span>Validating delivery serviceability for pincode {selectedAddr?.pincode}...</span>
                        </div>
                      )}

                      {!isValidatingAddress && addressValidation && addressValidation.serviceable && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '13px',
                            color: '#065F46',
                            padding: '10px 14px',
                            background: '#D1FAE5',
                            border: '1px solid #A7F3D0',
                            borderRadius: '8px',
                            marginBottom: '1rem',
                          }}
                        >
                          <Check size={16} color="#10B981" />
                          <span>
                            <strong>Pincode {selectedAddr?.pincode} is serviceable!</strong> Estimated delivery:{' '}
                            {addressValidation.estimatedDays || '2-4 business days'}.
                          </span>
                        </div>
                      )}

                      {!isValidatingAddress && addressValidationError && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '13px',
                            color: '#B91C1C',
                            padding: '10px 14px',
                            background: '#FEE2E2',
                            border: '1px solid #FCA5A5',
                            borderRadius: '8px',
                            marginBottom: '1rem',
                          }}
                        >
                          <AlertTriangle size={16} />
                          <span>{addressValidationError}</span>
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          type="button"
                          className={styles.addNewAddressBtn}
                          onClick={() => setIsAddingNewAddress(true)}
                        >
                          <Plus size={16} /> Add New Address
                        </button>

                        <button
                          type="button"
                          className={styles.nextStepBtnAlt}
                          onClick={handleProceedToPayment}
                          disabled={Boolean(isValidatingAddress || addressValidationError || (addressValidation && !addressValidation.serviceable))}
                          style={
                            Boolean(isValidatingAddress || addressValidationError || (addressValidation && !addressValidation.serviceable))
                              ? { opacity: 0.6, cursor: 'not-allowed' }
                              : undefined
                          }
                        >
                          Proceed to Payment <ChevronRight size={18} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Add New Address Form */
                    <form onSubmit={handleSaveNewAddress}>
                      <div className={styles.formSectionAlt}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                          <h3 className={styles.sectionTitleAlt}>
                            <User size={18} strokeWidth={1.5} /> Contact & Delivery Information
                          </h3>
                          {savedAddresses.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setIsAddingNewAddress(false)}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#F99205',
                                fontWeight: 600,
                                fontSize: '13px',
                                cursor: 'pointer',
                              }}
                            >
                              ← Back to Saved Addresses
                            </button>
                          )}
                        </div>

                        <div className={styles.formGrid}>
                          <div className={styles.inputGroup}>
                            <label className={styles.label}>Full Name</label>
                            <div className={styles.inputWrapper}>
                              <input
                                type="text"
                                required
                                className={styles.input}
                                placeholder="Enter your full name"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                              />
                            </div>
                          </div>

                          <div className={styles.inputGroup}>
                            <label className={styles.labelAlt}>Phone Number</label>
                            <div className={`${styles.inputWrapper} ${styles.phoneInputWrapper}`}>
                              <div className={styles.phonePrefixAlt}>
                                <span>🇮🇳</span>
                                <span>+91</span>
                              </div>
                              <div className={styles.verticalDividerAlt}></div>
                              <input
                                type="tel"
                                required
                                className={styles.inputAlt}
                                style={{ paddingLeft: '5.5rem' }}
                                placeholder="10-digit mobile number"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>

                        <div style={{ marginTop: '1.5rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#374151' }}>Address Details</h4>
                            <UseLocationButton
                              onLocationDetected={(addr: DetectedAddress) => {
                                if (addr.pincode) setZipCode(addr.pincode);
                                if (addr.city) setCity(addr.city);
                                if (addr.state) setStateName(addr.state);
                                if (addr.street) setBuildingStreet(addr.street);
                                if (addr.houseFlat) setHouseFlat(addr.houseFlat);
                              }}
                            />
                          </div>

                          <div className={styles.formGrid}>
                            <div className={styles.inputGroup}>
                              <label className={styles.label}>Flat / House No.</label>
                              <div className={styles.inputWrapper}>
                                <input
                                  type="text"
                                  className={styles.input}
                                  placeholder="e.g. Flat 402, Building A"
                                  value={houseFlat}
                                  onChange={(e) => setHouseFlat(e.target.value)}
                                />
                              </div>
                            </div>

                            <div className={styles.inputGroup}>
                              <label className={styles.label}>Building / Society / Street *</label>
                              <div className={styles.inputWrapper}>
                                <input
                                  type="text"
                                  required
                                  className={styles.input}
                                  placeholder="e.g. Sunshine Residency, MG Road"
                                  value={buildingStreet}
                                  onChange={(e) => setBuildingStreet(e.target.value)}
                                />
                              </div>
                            </div>

                            <div className={styles.inputGroup}>
                              <label className={styles.label}>Landmark (Optional)</label>
                              <div className={styles.inputWrapper}>
                                <input
                                  type="text"
                                  className={styles.input}
                                  placeholder="e.g. Opposite Metro Station"
                                  value={landmark}
                                  onChange={(e) => setLandmark(e.target.value)}
                                />
                              </div>
                            </div>

                            <div className={styles.inputGroup}>
                              <label className={styles.label}>City *</label>
                              <div className={styles.inputWrapper}>
                                <input
                                  type="text"
                                  required
                                  className={styles.input}
                                  placeholder="e.g. Mumbai"
                                  value={city}
                                  onChange={(e) => setCity(e.target.value)}
                                />
                              </div>
                            </div>

                            <div className={styles.inputGroup}>
                              <label className={styles.label}>State *</label>
                              <div className={styles.inputWrapper}>
                                <input
                                  type="text"
                                  required
                                  className={styles.input}
                                  placeholder="e.g. Maharashtra"
                                  value={stateName}
                                  onChange={(e) => setStateName(e.target.value)}
                                />
                              </div>
                            </div>

                            <div className={styles.inputGroup}>
                              <label className={styles.label}>Pincode *</label>
                              <div className={styles.inputWrapper}>
                                <input
                                  type="text"
                                  required
                                  maxLength={6}
                                  className={styles.input}
                                  placeholder="6-digit pincode"
                                  value={zipCode}
                                  onChange={(e) => setZipCode(e.target.value)}
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        {addressValidationError && (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              fontSize: '13px',
                              color: '#B91C1C',
                              padding: '10px 14px',
                              background: '#FEE2E2',
                              border: '1px solid #FCA5A5',
                              borderRadius: '8px',
                              marginTop: '1rem',
                            }}
                          >
                            <AlertTriangle size={16} />
                            <span>{addressValidationError}</span>
                          </div>
                        )}

                        <div style={{ marginTop: '1.5rem', display: 'flex', gap: '12px' }}>
                          <button
                            type="submit"
                            className={styles.nextStepBtnAlt}
                            disabled={isSavingNewAddress}
                          >
                            {isSavingNewAddress ? (
                              <>
                                <Loader2 size={16} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
                                Saving Address...
                              </>
                            ) : (
                              <>Save & Continue to Payment <ChevronRight size={18} /></>
                            )}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* STEP 2: PAYMENT METHOD SELECTION */}
              {currentStep === 2 && (
                <div className={styles.stepBodyAlt} id="payment-methods-section">
                  {/* Compact Delivery Summary Chip */}
                  <div className={styles.deliverySummaryBanner}>
                    <div className={styles.deliverySummaryContent}>
                      <div className={styles.deliveryPinIcon}>
                        <MapPin size={16} color="#EA580C" />
                      </div>
                      <div className={styles.deliveryTextWrap}>
                        <span className={styles.deliveryLabel}>Deliver to:</span>{' '}
                        <span className={styles.deliveryAddressText}>
                          {selectedAddr?.fullName ? <strong>{selectedAddr.fullName} — </strong> : ''}
                          {selectedAddr?.houseFlat || selectedAddr?.houseNumber ? `${selectedAddr?.houseFlat || selectedAddr?.houseNumber}, ` : ''}
                          {selectedAddr?.buildingStreet || selectedAddr?.street}, {selectedAddr?.city} ({selectedAddr?.pincode})
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={styles.changeAddressPillBtn}
                      onClick={() => setCurrentStep(1)}
                    >
                      Change
                    </button>
                  </div>

                  {isLoadingPaymentMethods && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '16px', color: '#666' }}>
                      <Loader2 size={18} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
                      <span>Checking eligible payment methods...</span>
                    </div>
                  )}

                  {!isLoadingPaymentMethods && paymentMethods.length === 0 && (
                    <div className={styles.paymentOptionsGrid} id="payment-methods-section">
                      <div
                        className={`${styles.paymentOptionCard} ${selectedPaymentMethod === 'COD' ? styles.selected : ''}`}
                        onClick={() => setSelectedPaymentMethod('COD')}
                      >
                        <div className={styles.paymentOptionHeader}>
                          <div className={styles.paymentOptionIcon}>
                            <Truck size={20} color="#ea580c" />
                          </div>
                          <div className={styles.paymentOptionDetails}>
                            <p className={styles.paymentOptionTitle}>Cash on Delivery (COD)</p>
                            <p className={styles.paymentOptionSubtitle}>Pay with cash when your package arrives</p>
                          </div>
                          <div className={styles.paymentRadioCircle}>
                            <div className={styles.paymentRadioDot} />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {!isLoadingPaymentMethods && paymentMethods.length > 0 && (
                    <div className={styles.paymentOptionsGrid}>
                      {paymentMethods.map((method) => {
                        const isSelected = selectedPaymentMethod === method.type;
                        const isAvailable = method.available;

                        const getMethodIcon = () => {
                          switch (method.type) {
                            case 'UPI':
                              return <Smartphone size={18} color="#EA580C" />;
                            case 'CARD':
                              return <CreditCard size={18} color="#EA580C" />;
                            case 'WALLET':
                              return <Wallet size={18} color="#EA580C" />;
                            case 'NETBANKING':
                              return <Building2 size={18} color="#EA580C" />;
                            case 'COD':
                            default:
                              return <Truck size={18} color="#EA580C" />;
                          }
                        };

                        return (
                          <div
                            key={method.type}
                            className={`${styles.paymentOptionCard} ${isSelected ? styles.selected : ''}`}
                            onClick={() => {
                              if (isAvailable) setSelectedPaymentMethod(method.type);
                            }}
                            style={!isAvailable ? { opacity: 0.5, cursor: 'not-allowed', background: '#F9FAFB' } : undefined}
                          >
                            <div className={styles.paymentOptionHeader}>
                              <div className={styles.paymentOptionIcon}>{getMethodIcon()}</div>
                              <div className={styles.paymentOptionDetails}>
                                <div className={styles.paymentOptionTitleRow}>
                                  <p className={styles.paymentOptionTitle}>{method.name || method.type}</p>
                                  {method.type === 'UPI' && <span className={styles.recommendedBadge}>FASTEST ⚡</span>}
                                  {method.type === 'COD' && activeCodFee > 0 ? (
                                    <span className={styles.extraFeeBadge}>+₹{activeCodFee} fee</span>
                                  ) : method.type !== 'COD' && method.extraFee && method.extraFee > 0 ? (
                                    <span className={styles.extraFeeBadge}>+₹{method.extraFee} fee</span>
                                  ) : null}
                                </div>
                                <p className={styles.paymentOptionSubtitle}>
                                  {isAvailable
                                    ? method.type === 'UPI'
                                      ? 'Google Pay, PhonePe, Paytm, QR & all UPI Apps'
                                      : method.type === 'COD'
                                      ? 'Pay upon package arrival'
                                      : 'Fast & 100% encrypted online payment'
                                    : cleanErrorText(method.reason) || 'Not available for this order'}
                                </p>
                              </div>
                              <div className={styles.paymentRadioCircle}>
                                {isSelected && <div className={styles.paymentRadioDot} />}
                              </div>
                            </div>

                            {/* Compact UPI Apps Strip */}
                            {isSelected && method.type === 'UPI' && (
                              <div className={styles.compactUpiStrip}>
                                <span className={styles.upiPill}>📸 Dynamic QR</span>
                                <span className={styles.upiPill}>Google Pay</span>
                                <span className={styles.upiPill}>PhonePe</span>
                                <span className={styles.upiPill}>Paytm</span>
                                <span className={styles.upiPill}>CRED</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Optional Delivery Instructions */}
                  <div className={styles.instructionsContainer}>
                    {!showInstructions && !deliveryInstructions ? (
                      <button
                        type="button"
                        className={styles.toggleInstructionsBtn}
                        onClick={() => setShowInstructions(true)}
                      >
                        + Add delivery instructions or note (optional)
                      </button>
                    ) : (
                      <div className={styles.instructionsInputBox}>
                        <label className={styles.instructionsLabel}>Delivery Instructions (Optional)</label>
                        <input
                          type="text"
                          className={styles.input}
                          placeholder="e.g. Please deliver after 5 PM / Leave at gate"
                          value={deliveryInstructions}
                          onChange={(e) => setDeliveryInstructions(e.target.value)}
                          maxLength={300}
                        />
                      </div>
                    )}
                  </div>

                  {/* Payment Error / Retry Banner */}
                  {orderError && (
                    <div
                      style={{
                        marginTop: '1rem',
                        padding: '0.85rem 1rem',
                        borderRadius: '10px',
                        background: '#FEF2F2',
                        border: '1px solid #FCA5A5',
                        color: '#991B1B',
                        fontSize: '0.875rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.4rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                        <AlertCircle size={17} color="#DC2626" />
                        <span>Payment Notice</span>
                      </div>
                      <p style={{ margin: 0, lineHeight: 1.4 }}>{orderError}</p>
                      {/* Retry re-opens Razorpay for the same hidden order.
                          Deliberately NOT a link to an order page: an unpaid
                          order is not visible to the customer. */}
                      {(paymentFlowState === 'cancelled' || paymentFlowState === 'failed') && (
                        <div style={{ marginTop: '0.4rem' }}>
                          <button
                            type="button"
                            onClick={handleRetryPayment}
                            disabled={isSubmittingOrder}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '7px 13px',
                              backgroundColor: '#DC2626',
                              color: '#FFFFFF',
                              border: 'none',
                              borderRadius: '7px',
                              fontSize: '0.825rem',
                              fontWeight: 600,
                              cursor: isSubmittingOrder ? 'not-allowed' : 'pointer',
                              opacity: isSubmittingOrder ? 0.6 : 1,
                            }}
                          >
                            <RotateCcw size={14} />{' '}
                            {isSubmittingOrder ? 'Opening payment…' : 'Try again'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Primary Order & Payment Action */}
                  <div className={styles.actionBtnWrap}>
                    <AnimatedOrderButton
                      onValidate={validatePlaceOrderForm}
                      onTriggerOrder={handleTriggerOrder}
                      onComplete={handleAnimatedComplete}
                      isSubmitting={isSubmittingOrder}
                      disabled={isSubmittingOrder || !selectedPaymentMethod}
                      label={
                        selectedPaymentMethod === 'COD'
                          ? `Place Order (Cash on Delivery) • ₹${effectiveGrandTotal.toLocaleString()}`
                          : `Proceed to Pay ₹${effectiveGrandTotal.toLocaleString()} Securely`
                      }
                      loadingText={
                        paymentStatusText ||
                        (selectedPaymentMethod === 'COD'
                          ? 'Placing Cash on Delivery order...'
                          : 'Opening secure payment gateway...')
                      }
                    />
                    <div className={styles.trustBadgesRow}>
                      <span>🔒 256-bit Encrypted Checkout</span>
                      <span>🛡️ 100% Buyer Protection</span>
                      <span>⚡ Instant Confirmation</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Floating Order Summary */}
          <div className={styles.summaryColumn}>
            <div className={styles.floatingSummaryCard}>
              <h2
                className={styles.summaryTitleAlt}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                Order Summary
                <span style={{ fontSize: '0.85rem', color: '#666', fontWeight: 500 }}>
                  ({totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'})
                </span>
              </h2>

              {/* Items List */}
              <div className={styles.checkoutStaticList}>
                {displayedItems.map((item) => {
                  const vipP = user?.isVip ? (item.variant?.vipPrice ?? item.product?.vipPrice) : null;
                  const itemPrice = (item as any).unitPrice ?? (vipP && vipP > 0 ? vipP : (item.variant ? (item.variant.discountPrice ?? item.variant.price) : (item.product?.discountPrice ?? item.product?.price ?? 0)));
                  const hasVipPrice = Boolean(user?.isVip && vipP && vipP > 0 && itemPrice === vipP);
                  const itemImage = item.variant?.imageUrl || item.variant?.images?.[0] || item.product?.imageUrl || item.product?.images?.[0];
                  const itemName = item.product?.name || 'Pet Product';
                  const variantName = item.variant?.name;

                  return (
                    <div key={item.id} className={styles.staticProductCard}>
                      <div className={styles.staticProductImage}>
                        <SafeImage
                          src={itemImage}
                          productName={itemName}
                          alt={itemName}
                          fill
                          style={{ objectFit: 'contain' }}
                          sizes="(max-width: 768px) 60px, 80px"
                        />
                      </div>
                      <div className={styles.staticProductInfo}>
                        <div className={styles.staticProductTop}>
                          <h3 className={styles.staticProductName}>{itemName}</h3>
                          <div className={styles.staticProductPrice}>
                            ₹{(itemPrice * item.quantity).toLocaleString()}
                          </div>
                        </div>
                        {hasVipPrice && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-300 mt-1"
                            style={{ width: 'fit-content' }}
                          >
                            VIP Member Price
                          </span>
                        )}
                        {variantName && (
                          <div style={{ fontSize: '12px', color: '#6B7280', marginTop: '2px' }}>
                            Variant: {variantName}
                          </div>
                        )}
                        <div className={styles.staticProductQty}>Qty: {item.quantity}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {hiddenItemsCount > 0 && (
                <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setIsItemsExpanded(!isItemsExpanded)}
                    className={styles.expandItemsBtn}
                  >
                    {isItemsExpanded ? 'Show less ↑' : `+ ${hiddenItemsCount} more items ↓`}
                  </button>
                </div>
              )}

              {/* Fees Structure Breakdown (Always visible, matches Buy Now & Cart checkout) */}
              <div
                style={{
                  border: '1px solid #EDE5D8',
                  borderRadius: '14px',
                  background: '#FFFDF9',
                  padding: '0.85rem 1rem',
                  marginBottom: '0.9rem',
                }}
              >
                <div
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    color: '#111C24',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    paddingBottom: '0.55rem',
                    marginBottom: '0.5rem',
                    borderBottom: '1px solid #EDE5D8',
                  }}
                >
                  Fees Structure
                </div>

                <div className={styles.summaryRowAlt}>
                  <span>MRP (incl. of all taxes)</span>
                  <span className={styles.summaryValueAlt}>₹{formatMoney(totalMrp)}</span>
                </div>

                <div className={styles.summaryRowAlt}>
                  <span>Discount on MRP</span>
                  <span
                    className={styles.summaryValueAlt}
                    style={{ color: discountOnMrp > 0 ? '#15803D' : '#6B7280', fontWeight: discountOnMrp > 0 ? 700 : 500 }}
                  >
                    {discountOnMrp > 0 ? `-₹${formatMoney(discountOnMrp)}` : '₹0'}
                  </span>
                </div>

                <div className={styles.summaryRowAlt}>
                  <span>
                    Coupon Discount
                    {appliedCoupon?.code ? ` (${appliedCoupon.code})` : ''}
                  </span>
                  {appliedCouponDiscount > 0 ? (
                    <span className={styles.summaryValueAlt} style={{ color: '#15803D', fontWeight: 700 }}>
                      -₹{formatMoney(appliedCouponDiscount)}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById('checkout-coupon-card');
                        if (el) {
                          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          const input = el.querySelector('input');
                          if (input) setTimeout(() => input.focus(), 250);
                        }
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: '#C95400',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      Apply Coupon
                    </button>
                  )}
                </div>

                <div className={styles.summaryRowAlt}>
                  <span>Delivery Fee</span>
                  <span
                    className={styles.shippingValueAlt}
                    style={{ color: deliveryFee === 0 ? '#15803D' : '#111C24', fontWeight: 700 }}
                  >
                    {deliveryFee === 0 ? 'Free shipping' : `₹${formatMoney(deliveryFee)}`}
                  </span>
                </div>

                {gstAmount > 0 && !isTaxInclusive && (
                  <div className={styles.summaryRowAlt}>
                    <span>GST {gstPercentage ? `(${gstPercentage}%)` : ''}</span>
                    <span className={styles.summaryValueAlt}>₹{formatMoney(adjustedGstAmount)}</span>
                  </div>
                )}

                {selectedPaymentMethod === 'COD' && activeCodFee > 0 && (
                  <div className={styles.summaryRowAlt} style={{ color: '#ea580c', fontWeight: 600 }}>
                    <span>Cash on Delivery Fee</span>
                    <span className={styles.summaryValueAlt} style={{ color: '#ea580c' }}>
                      +₹{formatMoney(activeCodFee)}
                    </span>
                  </div>
                )}

                {extraFeeAmount > 0 && (
                  <div className={styles.summaryRowAlt}>
                    <span>{extraFeeName || 'Handling Fee'}</span>
                    <span className={styles.summaryValueAlt}>₹{formatMoney(extraFeeAmount)}</span>
                  </div>
                )}

                {appliedCoinDiscount > 0 && (
                  <div className={styles.summaryRowAlt} style={{ color: '#15803D', fontWeight: 700 }}>
                    <span>KickCoins Discount</span>
                    <span className={styles.summaryValueAlt} style={{ color: '#15803D' }}>
                      -₹{formatMoney(appliedCoinDiscount)}
                    </span>
                  </div>
                )}

                <div
                  className={styles.summaryRowAlt}
                  style={{
                    marginTop: '0.5rem',
                    paddingTop: '0.6rem',
                    borderTop: '1px dashed #D6CFC5',
                    marginBottom: 0,
                    fontWeight: 800,
                    color: '#111C24',
                    fontSize: '0.96rem',
                  }}
                >
                  <span>Total Amount</span>
                  <span style={{ color: '#111C24', fontWeight: 800 }}>₹{formatMoney(effectiveGrandTotal)}</span>
                </div>
              </div>

              {/* Coupon Card */}
              <div id="checkout-coupon-card">
              <CouponCard
                isAuthenticated={true}
                orderAmount={subtotal}
                grandTotalBeforeCoupon={baseGrandTotalNoCoupon + activeCodFee}
                appliedCoupon={appliedCoupon}
                autoApplied={couponAutoApplied}
                notice={couponNotice}
                error={couponError}
                onApplyCode={handleApplyCouponCode}
                onRemove={handleRemoveCoupon}
              />
              </div>

              {/* KickCoins Box */}
              <KickCoinsBox
                quote={kickCoinsQuote}
                checked={!appliedCoupon && useKickCoins}
                hasActiveCoupon={Boolean(appliedCoupon)}
                onReplaceCouponWithCoins={() => {
                  handleRemoveCoupon();
                  setUseKickCoins(true);
                  if (typeof window !== 'undefined') sessionStorage.setItem('kickcoins_apply', '1');
                }}
                onChange={(next) => {
                  setUseKickCoins(next);
                  if (typeof window !== 'undefined') {
                    sessionStorage.setItem('kickcoins_apply', next ? '1' : '0');
                  }
                }}
              />

              {/* Grand Total Row */}
              <div className={styles.totalRowAlt}>
                <span className={styles.totalLabelAlt}>
                  Grand Total <span style={{ fontSize: '0.75rem', fontWeight: 'normal', color: '#888' }}>(incl. taxes)</span>
                </span>
                <span>
                  ₹{effectiveGrandTotal.toLocaleString('en-IN', { minimumFractionDigits: effectiveGrandTotal % 1 ? 2 : 0, maximumFractionDigits: 2 })}
                </span>
              </div>

              <div className={styles.sslFooter}>
                <Lock size={12} /> Secure 256-bit SSL Checkout
              </div>
            </div>
          </div>
        </div>
      </main>

      
      {/* Payment Cancellation / Interrupted Dialog Box */}
      {isCancelModalOpen && (
        <div
          className={styles.cancelModalBackdrop}
          onClick={() => setIsCancelModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-modal-title"
        >
          <div className={styles.cancelModalCard} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.cancelModalCloseBtn}
              onClick={() => setIsCancelModalOpen(false)}
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>

            <div className={styles.cancelModalIconWrap}>
              <AlertTriangle size={32} className={styles.cancelModalIcon} />
            </div>

            <h3 id="cancel-modal-title" className={styles.cancelModalTitle}>
              Payment Incomplete
            </h3>
            <p className={styles.cancelModalSubtitle}>
              {cancelModalReason || 'Your payment window was closed before completing the transaction. No order was placed.'}
            </p>

            <div className={styles.cancelReassuranceCard}>
              <div className={styles.reassuranceRow}>
                <div className={styles.reassuranceIconBadge}>
                  <Shield size={15} color="#10B981" />
                </div>
                <div className={styles.reassuranceText}>
                  <strong>No money was deducted</strong>
                  <span>Your bank account or card has not been charged.</span>
                </div>
              </div>
              <div className={styles.reassuranceRow}>
                <div className={styles.reassuranceIconBadge}>
                  <ShoppingBag size={15} color="#F99205" />
                </div>
                <div className={styles.reassuranceText}>
                  <strong>Cart items are safe</strong>
                  <span>All your selected products are still saved and ready for checkout.</span>
                </div>
              </div>
            </div>

            <div className={styles.cancelOrderSummaryPill}>
              <div className={styles.cancelSummaryItem}>
                <span className={styles.cancelSummaryLabel}>Total Amount:</span>
                <span className={styles.cancelSummaryValue}>₹{effectiveGrandTotal.toLocaleString()}</span>
              </div>
              <div className={styles.cancelSummaryItem}>
                <span className={styles.cancelSummaryLabel}>Method:</span>
                <span className={styles.cancelSummaryValue}>
                  {selectedPaymentMethod === 'UPI'
                    ? 'UPI / QR'
                    : selectedPaymentMethod === 'COD'
                    ? 'Cash on Delivery'
                    : selectedPaymentMethod}
                </span>
              </div>
            </div>

            <div className={styles.cancelModalActions}>
              <button
                type="button"
                className={styles.cancelRetryBtn}
                onClick={handleModalRetryPayment}
                disabled={isSubmittingOrder}
              >
                <RotateCcw size={17} />
                <span>{isSubmittingOrder ? 'Opening Payment...' : 'Try Payment Again'}</span>
              </button>

              <button
                type="button"
                className={styles.cancelChangeMethodBtn}
                onClick={handleModalChangeMethod}
              >
                <CreditCard size={17} />
                <span>Choose Another Payment Method</span>
              </button>

              <Link
                href="/"
                className={styles.cancelBackHomeBtn}
                onClick={() => setIsCancelModalOpen(false)}
              >
                <Home size={16} />
                <span>Back to Home</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Phone OTP Verification Modal */}
      {isPhoneModalOpen && (
        <div className={styles.modalBackdrop} onClick={() => !isVerifyingPhoneOtp && setIsPhoneModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleGroup}>
                <Shield size={20} color="#F28C0F" />
                <h2>Verify Mobile Number</h2>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setIsPhoneModalOpen(false)}
                disabled={isVerifyingPhoneOtp}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleVerifyCheckoutPhoneOtp} className={styles.modalForm}>
              <p style={{ fontSize: 13, color: '#6E6259', margin: '0 0 12px 0' }}>
                We sent a 6-digit OTP code to <strong>{phone}</strong>.
              </p>

              <div className={styles.inputGroup} style={{ marginBottom: 12 }}>
                <label className={styles.label}>6-Digit OTP</label>
                <input
                  type="text"
                  maxLength={6}
                  className={styles.input}
                  placeholder="Enter 6-digit code"
                  value={phoneOtp}
                  onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, ''))}
                  disabled={isVerifyingPhoneOtp}
                  required
                />
              </div>

              {phoneOtpError && (
                <div style={{ color: '#EF4444', fontSize: 12, marginBottom: 12 }}>
                  {phoneOtpError}
                </div>
              )}

              <button
                type="submit"
                className={styles.nextStepBtnAlt}
                style={{ width: '100%' }}
                disabled={isVerifyingPhoneOtp || phoneOtp.trim().length !== 6}
              >
                {isVerifyingPhoneOtp ? 'Verifying OTP...' : 'Verify & Confirm'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <Loader2 size={36} className="animate-spin" color="#F99205" />
        </div>
      }
    >
      <CheckoutPageContent />
    </Suspense>
  );
}
