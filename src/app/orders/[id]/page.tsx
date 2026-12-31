"use client";

import { use, useEffect, useState } from 'react';
import SafeImage from '@/components/ui/SafeImage';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCheck,
  FileText,
  Loader2,
  MapPin,
  Navigation,
  Package,
  PackageCheck,
  Phone,
  RefreshCw,
  RotateCcw,
  Truck,
  User,
  X,
  XCircle,
  AlertCircle,
  CreditCard,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import styles from './OrderDetails.module.css';
import { orderService } from '@/services/orderService';
import { productService } from '@/services/productService';
import {
  CancellationReasonOption,
  getCancellationBlockedReason,
  getCancellationMessage,
  getCancellationMode,
  getCancellationState,
  isOrderCancellable,
  normalizeCancellationReasons,
} from '@/lib/cancellation';
import CancelOrderModal from '@/components/orders/CancelOrderModal';
import dynamic from 'next/dynamic';
import KickCoinIcon from '@/components/kickcoins/KickCoinIcon';
import { PublicScratchCard, formatCoinsLabel } from '@/services/kickcoinsService';

const ScratchCardModal = dynamic(
  () => import('@/components/kickcoins/ScratchCardModal'),
  { ssr: false },
);
import { cleanErrorText, getUserFriendlyErrorMessage } from '@/lib/errors';

function getTimelineIcon(stage: string, isCancelled: boolean) {
  if (isCancelled && stage === 'CANCELLED') {
    return <XCircle size={14} strokeWidth={2.5} />;
  }
  switch (stage) {
    case 'ORDER_PLACED':
    case 'ORDER_CONFIRMED':
      return <FileCheck size={14} strokeWidth={2.5} />;
    case 'PACKED':
      return <Package size={14} strokeWidth={2.5} />;
    case 'SHIPPED':
      return <Truck size={14} strokeWidth={2.5} />;
    case 'IN_TRANSIT':
    case 'OUT_FOR_DELIVERY':
      return <Navigation size={14} strokeWidth={2.5} />;
    case 'DELIVERED':
      return <PackageCheck size={14} strokeWidth={2.5} />;
    case 'CANCELLED':
      return <XCircle size={14} strokeWidth={2.5} />;
    case 'SHIPMENT_CANCELLED':
    case 'PICKUP_SCHEDULED':
      return <Truck size={14} strokeWidth={2.5} />;
    case 'RETURN_REQUESTED':
    case 'RETURN_RECEIVED':
    case 'RTO_INITIATED':
    case 'RTO_DELIVERED':
      return <RotateCcw size={14} strokeWidth={2.5} />;
    case 'QC_PENDING':
    case 'QC_PASSED':
    case 'QC_FAILED':
    case 'REFUND_INITIATED':
    case 'REFUND_COMPLETED':
    case 'REFUND_FAILED':
    case 'NO_REFUND_REQUIRED':
      return <CreditCard size={14} strokeWidth={2.5} />;
    default:
      return <Package size={14} strokeWidth={2.5} />;
  }
}

function buildLifecycleTimeline(order: any, tracking: any, refundAudits: any[] = []) {
  const orderStatus = (order?.orderStatus || order?.status || 'PLACED').toUpperCase();
  const isCancelled = orderStatus === 'CANCELLED';
  const latestReturn = Array.isArray(order?.returns) && order.returns.length > 0 ? order.returns[0] : null;
  const isReturned =
    orderStatus === 'RETURN_INITIATED' ||
    orderStatus === 'RETURNED' ||
    Boolean(latestReturn);
  const isCod = String(order?.paymentMethod || '').toUpperCase() === 'COD';
  const payStatus = String(order?.paymentStatus || '').toUpperCase();

  const latestAudit =
    (Array.isArray(refundAudits) && refundAudits.length > 0 ? refundAudits[0] : null) ||
    (Array.isArray(order?.refundAudits) && order.refundAudits.length > 0 ? order.refundAudits[0] : null);

  if (isCancelled) {
    const baseSteps = Array.isArray(tracking?.timeline) && tracking.timeline.length > 0
      ? tracking.timeline.map((s: any) => ({ ...s, isCurrent: false }))
      : [
          {
            stage: 'ORDER_PLACED',
            title: 'Order Placed & Confirmed',
            location: null,
            timestamp: order?.createdAt || null,
            isCompleted: true,
            isCurrent: false,
            description: isCod ? 'Order placed with Cash on Delivery.' : 'Order placed and payment verified.',
          },
          {
            stage: 'CANCELLED',
            title: 'Order Cancelled',
            location: null,
            timestamp: order?.cancelledAt || null,
            isCompleted: true,
            isCurrent: false,
            description: order?.cancelReason ? `Reason: ${order.cancelReason}` : 'Order was cancelled.',
          },
        ];

    const hadShipment = Boolean(order?.trackingNumber || order?.shiprocketShipmentId);
    const courierName = tracking?.courierPartner || order?.courierPartner || 'the courier';

    const steps: any[] = [
      ...baseSteps,
      {
        stage: 'SHIPMENT_CANCELLED',
        title: hadShipment ? 'Courier Pickup Cancelled' : 'Cancelled Before Pickup',
        location: null,
        timestamp: order?.cancelledAt || null,
        isCompleted: true,
        isCurrent: false,
        description: hadShipment
          ? `Pickup request cancelled with ${courierName}${order?.trackingNumber ? ` (AWB: ${order.trackingNumber})` : ''}.`
          : 'Order was cancelled before courier handover.',
      },
    ];

    const hasCapturedOrRefund =
      Boolean(latestAudit) ||
      payStatus === 'REFUND_INITIATED' ||
      payStatus === 'REFUNDED' ||
      (!isCod && payStatus === 'COMPLETED');

    if (hasCapturedOrRefund) {
      const auditStatus = String(latestAudit?.status || '').toUpperCase();
      const isRefundDone =
        auditStatus === 'REFUNDED' ||
        auditStatus === 'COD_REFUNDED' ||
        payStatus === 'REFUNDED';
      const isRefundFailed = auditStatus === 'FAILED';
      const isRefundInitiated =
        isRefundDone ||
        auditStatus === 'REFUND_INITIATED' ||
        payStatus === 'REFUND_INITIATED';

      const refundAmt = latestAudit?.amount ?? order?.grandTotal ?? 0;
      const refundRef = latestAudit?.providerRefundId || latestAudit?.transactionReference;
      const refundFailure = cleanErrorText(latestAudit?.failureReason);

      steps.push({
        stage: 'REFUND_INITIATED',
        title: 'Refund Initiated',
        location: null,
        timestamp: latestAudit?.initiatedAt || order?.cancelledAt || null,
        isCompleted: isRefundInitiated,
        isCurrent: !isRefundDone && !isRefundFailed,
        description: isRefundInitiated
          ? `Refund of ₹${Number(refundAmt).toLocaleString('en-IN')} initiated to ${isCod ? 'bank/UPI' : 'original payment method'}${refundRef ? ` (Ref: ${refundRef})` : ''}.`
          : isRefundFailed
          ? `Automatic refund attempt failed${refundFailure ? `: ${refundFailure}` : ''}. Our team is reviewing.`
          : `Refund of ₹${Number(refundAmt).toLocaleString('en-IN')} queued for processing.`,
      });

      steps.push({
        stage: isRefundFailed ? 'REFUND_FAILED' : 'REFUND_COMPLETED',
        title: isRefundDone
          ? 'Payment Received (Refund Completed)'
          : isRefundFailed
          ? 'Refund Requires Manual Review'
          : 'Payment Credited to Account',
        location: null,
        timestamp: isRefundDone ? (latestAudit?.completedAt || order?.updatedAt || null) : null,
        isCompleted: isRefundDone,
        isCurrent: isRefundDone || isRefundFailed,
        description: isRefundDone
          ? `₹${Number(refundAmt).toLocaleString('en-IN')} credited${refundRef ? ` • Reference ID: ${refundRef}` : ''}.`
          : isRefundFailed
          ? 'Our support team will process your refund manually and notify you.'
          : 'Usually settles within 3–5 business days via Razorpay / bank.',
      });
    } else {
      steps.push({
        stage: 'NO_REFUND_REQUIRED',
        title: 'No Payment Refund Needed',
        location: null,
        timestamp: order?.cancelledAt || null,
        isCompleted: true,
        isCurrent: true,
        description: isCod
          ? 'Cash on Delivery order cancelled — no amount was charged.'
          : 'Payment was not captured — no refund required.',
      });
    }

    return steps;
  }

  if (isReturned && latestReturn) {
    const retStatus = String(latestReturn.status || 'INITIATED').toUpperCase();
    const qcStatus = String(latestReturn.qcStatus || '').toUpperCase();
    const isRejected = retStatus === 'RETURN_REJECTED' || qcStatus === 'FAILED';
    const isReceivedOrBeyond = [
      'RETURN_RECEIVED',
      'COD_REFUND_PENDING',
      'COD_REFUNDED',
      'REFUND_INITIATED',
      'REFUNDED',
      'RETURN_REJECTED',
    ].includes(retStatus);
    const isPickupDone = Boolean(latestReturn.returnAwb || latestReturn.pickupScheduledDate) || isReceivedOrBeyond || retStatus === 'PICKUP_SCHEDULED' || retStatus === 'PICKED_UP';
    const isQcDone = qcStatus === 'PASSED' || qcStatus === 'FAILED';

    const auditStatus = String(latestAudit?.status || '').toUpperCase();
    const isRefundDone =
      retStatus === 'REFUNDED' ||
      retStatus === 'COD_REFUNDED' ||
      auditStatus === 'REFUNDED' ||
      auditStatus === 'COD_REFUNDED' ||
      payStatus === 'REFUNDED';
    const isRefundInitiated =
      isRefundDone ||
      retStatus === 'REFUND_INITIATED' ||
      retStatus === 'COD_REFUND_PENDING' ||
      auditStatus === 'REFUND_INITIATED' ||
      payStatus === 'REFUND_INITIATED';

    const refundAmt = latestAudit?.amount ?? latestReturn.refundAmount ?? order?.grandTotal ?? 0;
    const refundRef =
      latestAudit?.providerRefundId ||
      latestAudit?.transactionReference ||
      latestReturn.transactionReference;

    const steps: any[] = [
      {
        stage: 'ORDER_PLACED',
        title: 'Order Delivered',
        location: null,
        timestamp: order?.deliveryDate || order?.createdAt || null,
        isCompleted: true,
        isCurrent: false,
        description: 'Order was delivered to your address.',
      },
      {
        stage: 'RETURN_REQUESTED',
        title: 'Return Requested',
        location: null,
        timestamp: latestReturn.createdAt || null,
        isCompleted: true,
        isCurrent: !isPickupDone,
        description: 'Your return request was submitted.',
      },
      {
        stage: 'PICKUP_SCHEDULED',
        title: latestReturn.returnAwb ? 'Pickup Scheduled / Picked Up' : 'Reverse Pickup Pending',
        location: null,
        timestamp: latestReturn.pickupScheduledDate || null,
        isCompleted: isPickupDone,
        isCurrent: isPickupDone && !isReceivedOrBeyond,
        description: latestReturn.returnAwb
          ? `Courier: ${latestReturn.courierPartner || 'Delhivery'} • Return AWB: ${latestReturn.returnAwb}`
          : 'Courier pickup will be scheduled shortly.',
      },
      {
        stage: 'RETURN_RECEIVED',
        title: 'Received at Warehouse',
        location: null,
        timestamp: null,
        isCompleted: isReceivedOrBeyond,
        isCurrent: retStatus === 'RETURN_RECEIVED' && !isQcDone,
        description: isReceivedOrBeyond
          ? 'Returned package reached our warehouse for inspection.'
          : 'Waiting for returned package to reach warehouse.',
      },
      {
        stage: qcStatus === 'FAILED' ? 'QC_FAILED' : qcStatus === 'PASSED' ? 'QC_PASSED' : 'QC_PENDING',
        title:
          qcStatus === 'PASSED'
            ? 'Quality Check (QC) Passed'
            : qcStatus === 'FAILED'
            ? 'Quality Check (QC) Failed'
            : 'Quality Check (QC)',
        location: null,
        timestamp: latestReturn.qcCompletedAt || null,
        isCompleted: isQcDone,
        isCurrent: isRejected || (isReceivedOrBeyond && !isQcDone),
        description: latestReturn.qcNotes
          ? latestReturn.qcNotes
          : qcStatus === 'PASSED'
          ? 'Item passed quality inspection.'
          : qcStatus === 'FAILED'
          ? 'Item did not pass quality inspection — return rejected.'
          : 'Warehouse team will inspect item condition upon receipt.',
      },
    ];

    if (!isRejected) {
      steps.push({
        stage: 'REFUND_INITIATED',
        title: isCod && retStatus === 'COD_REFUND_PENDING' ? 'COD Refund Pending Payout' : 'Refund Initiated',
        location: null,
        timestamp: latestAudit?.initiatedAt || latestReturn.qcCompletedAt || null,
        isCompleted: isRefundInitiated,
        isCurrent: isRefundInitiated && !isRefundDone,
        description: isRefundInitiated
          ? isCod && retStatus === 'COD_REFUND_PENDING'
            ? `QC passed. COD refund of ₹${Number(refundAmt).toLocaleString('en-IN')} is queued for manual transfer.`
            : `Refund of ₹${Number(refundAmt).toLocaleString('en-IN')} initiated${refundRef ? ` (Ref: ${refundRef})` : ''}.`
          : 'Refund will initiate automatically once QC passes.',
      });

      steps.push({
        stage: 'REFUND_COMPLETED',
        title: 'Payment Received (Refund Completed)',
        location: null,
        timestamp: isRefundDone ? (latestAudit?.completedAt || latestReturn.refundedAt || null) : null,
        isCompleted: isRefundDone,
        isCurrent: isRefundDone,
        description: isRefundDone
          ? `₹${Number(refundAmt).toLocaleString('en-IN')} refunded${refundRef ? ` • Reference ID: ${refundRef}` : ''}.`
          : 'Credited once bank/Razorpay settlement completes.',
      });
    }

    return steps;
  }

  return getCustomerTimeline(order, tracking);
}

// The server builds the timeline from real courier scan events (or, before the
// first scan, a status-only summary). This local fallback is only used if the
// tracking call failed, and mirrors that summary: no invented hub names,
// locations or timestamps.
function getCustomerTimeline(order: any, tracking: any) {
  if (Array.isArray(tracking?.timeline) && tracking.timeline.length > 0) {
    return tracking.timeline;
  }

  const orderStatus = (order?.orderStatus || order?.status || 'PLACED').toUpperCase();
  const isCancelled = orderStatus === 'CANCELLED';
  const isRTO = orderStatus === 'RETURN_INITIATED' || orderStatus === 'RETURNED';
  const isFinal = orderStatus === 'DELIVERED' || orderStatus === 'RETURNED';
  const isCod = String(order?.paymentMethod || '').toUpperCase() === 'COD';

  const statusOrder = ['PLACED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
  const currentStatusIndex = statusOrder.indexOf(orderStatus);

  const courier = tracking?.courierPartner || order?.courierPartner || null;
  const awb = tracking?.awbNumber || tracking?.trackingNumber || order?.trackingNumber || null;

  const placed = {
    stage: 'ORDER_PLACED',
    title: 'Order Placed & Confirmed',
    location: null,
    timestamp: order?.createdAt,
    isCompleted: true,
    isCurrent: !isCancelled && !isRTO && currentStatusIndex <= 0,
    description: isCod ? 'Order placed with Cash on Delivery.' : 'Order placed and payment verified.',
  };

  if (isCancelled) {
    return [
      { ...placed, isCurrent: false },
      {
        stage: 'CANCELLED',
        title: 'Order Cancelled',
        location: null,
        timestamp: order?.cancelledAt || null,
        isCompleted: true,
        isCurrent: true,
        description: order?.cancelReason ? `Reason: ${order.cancelReason}` : 'Order was cancelled.',
      },
    ];
  }

  return [
    placed,
    {
      stage: 'PACKED',
      title: 'Packed at Warehouse',
      location: null,
      timestamp: null,
      isCompleted: currentStatusIndex >= 2 || isRTO,
      isCurrent: currentStatusIndex === 1 || currentStatusIndex === 2,
      description: 'Items packed and ready to ship.',
    },
    {
      stage: 'SHIPPED',
      title: 'Handed Over to Courier',
      location: null,
      timestamp: null,
      isCompleted: currentStatusIndex >= 3 || isRTO,
      isCurrent: currentStatusIndex === 3,
      description: courier && awb ? `Handed over to ${courier} under AWB ${awb}.` : 'Handed over to the courier.',
    },
    {
      stage: 'IN_TRANSIT',
      title: 'In Transit',
      location: null,
      timestamp: null,
      isCompleted: currentStatusIndex >= 4 || isRTO,
      isCurrent: false,
      description: 'On the way with the courier.',
    },
    {
      stage: 'OUT_FOR_DELIVERY',
      title: 'Out for Delivery',
      location: null,
      timestamp: null,
      isCompleted: currentStatusIndex >= 4,
      isCurrent: currentStatusIndex === 4,
      description: 'Out for delivery.',
    },
    {
      stage: isRTO ? 'RTO_INITIATED' : 'DELIVERED',
      title: isRTO ? 'Return to Origin (RTO)' : 'Delivered to Recipient',
      location: null,
      timestamp: isFinal ? order?.deliveryDate || null : null,
      isCompleted: isFinal,
      isCurrent: isFinal || orderStatus === 'RETURN_INITIATED',
      description: isRTO ? 'Shipment marked for Return to Origin.' : 'Package delivered.',
    },
  ];
}

function formatFullAddress(addr: any): string[] {
  if (!addr) return ['No delivery address recorded.'];
  if (typeof addr === 'string') return [addr];
  const lines: string[] = [];
  if (addr.addressLine1 || addr.street || addr.address) {
    lines.push(String(addr.addressLine1 || addr.street || addr.address).trim());
  }
  if (addr.addressLine2) {
    lines.push(String(addr.addressLine2).trim());
  }
  if (addr.landmark) {
    lines.push(`Landmark: ${String(addr.landmark).trim()}`);
  }
  const cityStatePincode = [addr.city, addr.state, addr.pincode || addr.zipCode || addr.postalCode].filter(Boolean).join(', ');
  if (cityStatePincode) {
    lines.push(cityStatePincode);
  }
  if (addr.country && String(addr.country).toLowerCase() !== 'india') {
    lines.push(String(addr.country).trim());
  }
  return lines.length > 0 ? lines : ['Address provided at checkout'];
}

export default function OrderDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const orderId = resolvedParams.id;
  const router = useRouter();

  const [order, setOrder] = useState<any | null>(null);
  const [tracking, setTracking] = useState<any | null>(null);
  const [refundAudits, setRefundAudits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Actions state
  const [isReordering, setIsReordering] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Cancel modal state
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [activeScratchCard, setActiveScratchCard] = useState<PublicScratchCard | null>(null);
  // Reason catalog comes from the backend; the client keeps no list of its own.
  const [cancellationReasons, setCancellationReasons] = useState<CancellationReasonOption[]>([]);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const copyToClipboard = (text: string, fieldName: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedField(fieldName);
      showToast(`Copied ${fieldName} to clipboard!`, 'success');
      setTimeout(() => setCopiedField(null), 2500);
    }).catch(() => {
      showToast('Failed to copy to clipboard', 'error');
    });
  };

  const fetchOrderDetails = async () => {
    if (!orderId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await orderService.getOrderById(orderId);
      if (res.success && res.order) {
        let orderData = { ...res.order };
        if (Array.isArray(orderData.items)) {
          const enrichedItems = await Promise.all(
            orderData.items.map(async (item: any) => {
              if (item.imageUrl || item.image) {
                return item;
              }
              if (item.productId) {
                try {
                  const prodRes = await productService.getProductById(item.productId);
                  if (prodRes && prodRes.success && prodRes.product) {
                    const prod = prodRes.product;
                    let img = prod.imageUrl;
                    if (!img && Array.isArray(prod.images) && prod.images.length > 0) {
                      img = typeof prod.images[0] === 'string' ? prod.images[0] : (prod.images[0] as any)?.url;
                    }
                    if (item.variantId && Array.isArray(prod.variants)) {
                      const v = prod.variants.find((vr: any) => vr.id === item.variantId);
                      if (v?.imageUrl) {
                        img = v.imageUrl;
                      } else if (Array.isArray(v?.images) && v.images.length > 0) {
                        img = typeof v.images[0] === 'string' ? v.images[0] : (v.images[0] as any)?.url;
                      }
                    }
                    return {
                      ...item,
                      imageUrl: img || item.imageUrl,
                      image: img || item.image,
                      productSlug: item.productSlug || prod.slug,
                      brand: item.brand || prod.brand,
                    };
                  }
                } catch (e) {
                  console.warn('Could not enrich item image on client:', e);
                }
              }
              return item;
            })
          );
          orderData.items = enrichedItems;
        }
        setOrder(orderData);

        // Backend-owned reason catalog drives the cancel dropdown.
        const reasons = normalizeCancellationReasons(
          res.cancellationReasons ?? orderData.cancellationReasons,
        );
        setCancellationReasons(reasons);
      } else {
        setError('Order details could not be retrieved.');
      }

      // Fetch tracking info & refund history in parallel (graceful if unavailable)
      const [trackRes, refundRes] = await Promise.allSettled([
        orderService.getOrderTracking(orderId),
        orderService.getOrderRefundHistory(orderId),
      ]);
      if (trackRes.status === 'fulfilled' && trackRes.value?.success) {
        setTracking(trackRes.value.tracking || trackRes.value);
      }
      if (refundRes.status === 'fulfilled' && refundRes.value?.success) {
        const list = refundRes.value.data || refundRes.value.audits;
        if (Array.isArray(list)) {
          setRefundAudits(list);
        }
      }
    } catch (err: any) {
      console.error('Failed to load order:', err);
      setError(getUserFriendlyErrorMessage(err, 'Failed to load order details. Please check your internet connection.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (orderId) {
      document.title = `Order #${orderId} Details | KickAt`;
      fetchOrderDetails();
    }
  }, [orderId]);

  const handleReorder = async () => {
    if (!orderId) return;
    setIsReordering(true);
    try {
      const res = await orderService.reorder(orderId);
      if (res && res.success) {
        showToast('Items added to your cart successfully!', 'success');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('cart-item-added'));
        }
      } else {
        showToast('Items added to cart!', 'success');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('cart-item-added'));
        }
      }
    } catch (err: any) {
      console.error('Reorder failed:', err);
      showToast(getUserFriendlyErrorMessage(err, 'Failed to reorder items.'), 'error');
    } finally {
      setIsReordering(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!orderId) return;
    setIsDownloadingPdf(true);
    try {
      await orderService.downloadInvoicePdf(orderId, order?.orderNumber || orderId);
      showToast('Invoice PDF downloaded successfully.', 'success');
    } catch (err: any) {
      console.error('Download invoice failed:', err);
      showToast(getUserFriendlyErrorMessage(err, 'Failed to download invoice PDF. Opening online invoice...'), 'error');
      router.push(`/orders/${orderId}/invoice`);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleCancelCompleted = async (result: {
    message: string;
    tone: 'success' | 'info' | 'error';
  }) => {
    showToast(result.message, result.tone === 'error' ? 'error' : 'success');
    await fetchOrderDetails();
  };

  // Loading Skeleton
  if (loading) {
    return (
      <div className={styles.pageWrapper}>
        <div className={styles.container}>
          {/* Top Bar Skeleton */}
          <div className={styles.topBar}>
            <div className={`${styles.skel} ${styles.skelBack}`} />
            <div className={styles.topBarActions}>
              <div className={`${styles.skel} ${styles.skelTopBtn}`} />
              <div className={`${styles.skel} ${styles.skelTopBtn}`} />
            </div>
          </div>

          {/* Header Card Skeleton */}
          <div className={styles.skelCard} style={{ minHeight: '140px' }}>
            <div className={`${styles.skel} ${styles.skelPill}`} />
            <div className={`${styles.skel} ${styles.skelTitle}`} />
            <div className={`${styles.skel} ${styles.skelSubtitle}`} />
          </div>

          {/* Items Card Skeleton */}
          <div className={styles.skelCard} style={{ minHeight: '180px' }}>
            <div className={styles.skelProductRow}>
              <div className={`${styles.skel} ${styles.skelThumb}`} />
              <div style={{ flex: 1 }}>
                <div className={`${styles.skel} ${styles.skelLineLong}`} />
                <div className={`${styles.skel} ${styles.skelLineShort}`} />
              </div>
            </div>
          </div>

          {/* Tracking Skeleton */}
          <div className={styles.skelCard} style={{ minHeight: '220px' }}>
            <div className={`${styles.skel} ${styles.skelLineLong}`} style={{ width: '40%' }} />
            <div className={`${styles.skel} ${styles.skelLineLong}`} style={{ height: '70px', marginTop: '14px' }} />
          </div>

          {/* 2 Col Details Skeleton */}
          <div className={styles.detailsGrid}>
            <div className={styles.skelCard} style={{ minHeight: '200px' }} />
            <div className={styles.skelCard} style={{ minHeight: '200px' }} />
          </div>
        </div>
      </div>
    );
  }

  // Error State
  if (error || !order) {
    return (
      <div className={styles.pageWrapper}>
        <div className={styles.container}>
          <div className={styles.errorCard}>
            <div className={styles.errorIconWrap}>
              <AlertCircle size={32} />
            </div>
            <h1 className={styles.errorTitle}>Order Not Found</h1>
            <p className={styles.errorDesc}>
              {error || `We could not find order #${orderId}. It may not exist or you might need to log in to view it.`}
            </p>
            <div className={styles.errorActions}>
              <Link href="/orders" className={styles.errorBtnPrimary}>
                <ArrowLeft size={16} />
                <span>Back to Orders</span>
              </Link>
              <button type="button" onClick={fetchOrderDetails} className={styles.errorBtnSecondary}>
                <RefreshCw size={16} />
                <span>Retry</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Formatting helpers
  const formattedDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Recently Placed';

  const orderStatusUpper = (order.orderStatus || order.status || 'PLACED').toUpperCase();
  const isCancelled = orderStatusUpper === 'CANCELLED';
  const isDelivered = orderStatusUpper === 'DELIVERED';
  const isShipped = orderStatusUpper === 'SHIPPED';
  const isOutForDelivery = orderStatusUpper === 'OUT_FOR_DELIVERY';
  const isReturned = orderStatusUpper === 'RETURNED' || orderStatusUpper === 'RETURN_INITIATED';
  // Backend is the single source of truth for cancellability and messages.
  const cancellable = isOrderCancellable(order);
  const cancellationMode = getCancellationMode(order);
  const cancellationState = getCancellationState(order);
  const cancellationMessage = getCancellationMessage(order);
  const cancellationBlockedReason = getCancellationBlockedReason(order);

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'DELIVERED':
        return {
          icon: <CheckCircle2 size={16} strokeWidth={2.5} />,
          badgeClass: styles.badgeGreen,
          label: 'Delivered',
          title: 'Your order has been delivered.',
          subtitle: order.deliveryDate || order.estimatedDelivery
            ? `Delivered on ${new Date(order.deliveryDate || order.estimatedDelivery).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`
            : 'Package successfully received.',
        };
      case 'SHIPPED':
        return {
          icon: <Truck size={16} strokeWidth={2.5} />,
          badgeClass: styles.badgeBlue,
          label: 'Shipped',
          title: 'Your order is on the way!',
          subtitle: tracking?.courierPartner
            ? `Dispatched with ${tracking.courierPartner} • Tracking #${tracking.trackingNumber || order.trackingNumber || order.orderNumber}`
            : 'Package is in transit to your delivery address.',
        };
      case 'OUT_FOR_DELIVERY':
        return {
          icon: <Navigation size={16} strokeWidth={2.5} />,
          badgeClass: styles.badgeAmber,
          label: 'Out for Delivery',
          title: 'Out for delivery today!',
          subtitle: 'Our delivery partner is in your area and will arrive soon.',
        };
      case 'CANCELLED':
        return {
          icon: <XCircle size={16} strokeWidth={2.5} />,
          badgeClass: styles.badgeRed,
          label: 'Cancelled',
          title: 'This order was cancelled.',
          subtitle: order.cancelReason ? `Reason: ${order.cancelReason}` : 'Cancelled by customer or store manager.',
        };
      case 'RETURNED':
      case 'RETURN_INITIATED':
        return {
          icon: <RotateCcw size={16} strokeWidth={2.5} />,
          badgeClass: styles.badgePurple,
          label: 'Returned',
          title: 'This order was returned.',
          subtitle: 'Return request processed and refunded.',
        };
      case 'RTO_INITIATED':
      case 'RTO_IN_TRANSIT':
        return {
          icon: <RotateCcw size={16} strokeWidth={2.5} />,
          badgeClass: styles.badgeAmber,
          label: cancellationState === 'CANCELLATION_STARTED' ? 'Cancellation Started' : 'Returning to Warehouse',
          title: cancellationState === 'CANCELLATION_STARTED' ? 'Cancellation started.' : 'Returning to warehouse.',
          subtitle: cancellationMessage || 'The parcel is on its way back to our warehouse.',
        };
      case 'RTO_DELIVERED':
        return {
          icon: <RotateCcw size={16} strokeWidth={2.5} />,
          badgeClass: styles.badgePurple,
          label: 'Returned to Warehouse',
          title: 'Parcel returned to our warehouse.',
          subtitle: cancellationMessage || 'Our warehouse has received the returned parcel.',
        };
      case 'CONFIRMED':
      case 'PROCESSING':
      case 'PACKED':
      case 'PLACED':
      default:
        return {
          icon: <Package size={16} strokeWidth={2.5} />,
          badgeClass: styles.badgeAmber,
          label:
            cancellationState === 'PENDING_COURIER_CANCEL'
              ? 'Cancelling'
              : status === 'CONFIRMED'
                ? 'Confirmed'
                : status === 'PROCESSING'
                  ? 'Processing'
                  : status === 'PACKED'
                    ? 'Packed'
                    : 'Placed',
          title:
            cancellationState === 'PENDING_COURIER_CANCEL'
              ? 'Cancellation is being processed.'
              : 'Your order is confirmed & in progress.',
          subtitle:
            cancellationState === 'PENDING_COURIER_CANCEL'
              ? cancellationMessage || 'We are confirming cancellation with the courier.'
              : `Order placed on ${formattedDate} • We are preparing your items.`,
        };
    }
  };

  const statusConfig = getStatusConfig(orderStatusUpper);
  const items: any[] = Array.isArray(order.items) ? order.items : [];
  const timelineItems = buildLifecycleTimeline(order, tracking, refundAudits);
  const latestReturn = Array.isArray(order.returns) && order.returns.length > 0 ? order.returns[0] : null;
  const isReturnAllowed = order.returnable !== undefined ? Boolean(order.returnable) : isDelivered && !latestReturn;
  const returnWindowDays = order.returnWindowDays ?? 7;
  const fullOrderNumber = String(order.orderNumber || order.id || orderId);
  const fullAwb = String(tracking?.awbNumber || tracking?.trackingNumber || order.trackingNumber || '');
  const addressLines = formatFullAddress(order.address);

  // Pricing calculations
  const subtotal = order.subtotal ?? items.reduce((s: number, it: any) => s + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0);
  const deliveryFee = Number(order.deliveryFee ?? 0);
  const isFreeDelivery = deliveryFee === 0;
  const gstAmount = Number(order.gstAmount ?? 0);
  const extraFee = Number(order.extraFeeAmount ?? 0) + Number(order.codFee ?? 0);
  const discountAmount = Number(order.discountAmount ?? 0);
  const grandTotal = Number(order.grandTotal ?? order.totalAmount ?? subtotal);
  // Only display a "+GST" row on legacy orders where GST was actually added on top.
  const hasExclusiveGst =
    gstAmount > 0 &&
    grandTotal >
      subtotal +
        deliveryFee +
        extraFee -
        Number(order.couponDiscount ?? 0) -
        Number(order.coinDiscount ?? 0) -
        discountAmount +
        0.5;

  // Payment badge details
  const rawPayStatus = String(order.paymentStatus || '').toUpperCase();
  const payMethod = order.paymentMethod || 'Online';
  let payStatusLabel = `Paid via ${payMethod}`;
  let payBadgeClass = styles.payBadgeGreen;

  if (isCancelled) {
    if (['REFUNDED', 'REFUND_INITIATED'].includes(rawPayStatus)) {
      payStatusLabel = 'Refund Processed';
      payBadgeClass = styles.payBadgePurple;
    } else if (rawPayStatus === 'PAID' || rawPayStatus === 'CAPTURED') {
      payStatusLabel = 'Refund Pending';
      payBadgeClass = styles.payBadgeAmber;
    } else if (payMethod.toLowerCase() === 'cod') {
      payStatusLabel = 'Cash on Delivery (Cancelled)';
      payBadgeClass = styles.payBadgeGrey;
    } else if (rawPayStatus === 'PENDING' || rawPayStatus === 'FAILED' || rawPayStatus === 'UNPAID') {
      payStatusLabel = 'Cancelled (Unpaid)';
      payBadgeClass = styles.payBadgeGrey;
    } else {
      payStatusLabel = 'Cancelled';
      payBadgeClass = styles.payBadgeGrey;
    }
  } else if (rawPayStatus === 'PENDING') {
    payStatusLabel = payMethod.toLowerCase() === 'cod' ? 'Cash on Delivery (Pending)' : `Pending via ${payMethod}`;
    payBadgeClass = styles.payBadgeAmber;
  } else if (rawPayStatus === 'FAILED') {
    payStatusLabel = 'Payment Failed';
    payBadgeClass = styles.payBadgeRed;
  } else if (payMethod.toLowerCase() === 'cod') {
    payStatusLabel = rawPayStatus === 'COMPLETED' ? 'Paid on Delivery (COD)' : 'Pay on Delivery (COD)';
    payBadgeClass = rawPayStatus === 'COMPLETED' ? styles.payBadgeGreen : styles.payBadgeAmber;
  }

  return (
    <div className={styles.pageWrapper}>
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="alert"
          className={`${styles.toast} ${toastMessage.type === 'success' ? styles.toastSuccess : styles.toastError}`}
        >
          {toastMessage.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{toastMessage.text}</span>
        </div>
      )}

      <div className={styles.container}>
        
        {/* TOP BAR: Back Link & Header Action Buttons */}
        <div className={styles.topBar}>
          <Link href="/orders" className={styles.backBtn} aria-label="Back to orders list">
            <ArrowLeft size={16} />
            <span>Back to Orders</span>
          </Link>

          <div className={styles.topBarActions}>
            {/* Track Order — visible when shipped or out for delivery */}
            {(isShipped || isOutForDelivery) && (
              <Link href={`/orders/${order.id}/tracking`} className={styles.topBtnPrimary} aria-label="Track this order">
                <Truck size={15} />
                <span>Track Order</span>
              </Link>
            )}

            {/* Invoice Link */}
            <Link href={`/orders/${order.id}/invoice`} className={styles.topBtnSecondary} aria-label="View Invoice">
              <FileText size={15} />
              <span>Invoice</span>
            </Link>

            {/* Cancel Button — shown only when the backend says so */}
            {cancellable && (
              <button
                type="button"
                className={styles.topBtnDanger}
                onClick={() => setShowCancelModal(true)}
                aria-label={cancellationMode === 'START_CANCELLATION' ? 'Start cancellation for this order' : 'Cancel this order'}
              >
                <XCircle size={15} />
                <span>{cancellationMode === 'START_CANCELLATION' ? 'Start Cancellation' : 'Cancel Order'}</span>
              </button>
            )}

            {/* Why cancelling is unavailable, in the backend's own words. */}
            {!cancellable && cancellationBlockedReason && !isCancelled && !cancellationState && (
              <span className={styles.topBtnNote} title={cancellationBlockedReason}>
                {cancellationBlockedReason}
              </span>
            )}

            {/* Buy Again (Delivered, Cancelled, Returned) */}
            {(isDelivered || isCancelled || isReturned) && (
              <button
                type="button"
                className={isCancelled ? styles.topBtnSecondaryHighlight : styles.topBtnPrimary}
                disabled={isReordering}
                onClick={handleReorder}
                aria-label="Buy all items in this order again"
              >
                {isReordering ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Adding…</span>
                  </>
                ) : (
                  <>
                    <RefreshCw size={15} />
                    <span>Buy Again</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* 1. ORDER SUMMARY & STATUS HERO CARD */}
        <section className={styles.heroCard}>
          {/* Header Row: Order Number & Date */}
          <div className={styles.heroTopRow}>
            <div className={styles.orderIdGroup}>
              <span className={styles.orderIdLabel}>Order</span>
              <span className={styles.orderIdValue}>#{fullOrderNumber}</span>
              <button
                type="button"
                className={`${styles.copyBtn} ${copiedField === 'Order ID' ? styles.copied : ''}`}
                onClick={() => copyToClipboard(fullOrderNumber, 'Order ID')}
                aria-label="Copy Order ID"
                title="Copy full Order ID"
              >
                {copiedField === 'Order ID' ? <Check size={13} /> : <Copy size={13} />}
              </button>
              <span className={styles.metaDot}>•</span>
              <span className={styles.orderDateValue}>{formattedDate}</span>
            </div>
          </div>

          {/* Status Headline Block */}
          <div className={styles.statusBlock}>
            <div className={`${styles.statusBadge} ${statusConfig.badgeClass}`}>
              {statusConfig.icon}
              <span>{statusConfig.label}</span>
            </div>
            <h1 className={styles.heroTitle}>{statusConfig.title}</h1>
            <p className={styles.heroSubtitle}>{statusConfig.subtitle}</p>
          </div>
        </section>

        {/* CANCELLATION STATUS / REFUND BANNER */}
        {(cancellationState === 'PENDING_COURIER_CANCEL' ||
          cancellationState === 'CANCELLATION_STARTED' ||
          cancellationState === 'CLOSED_DELIVERED' ||
          isOutForDelivery) && (
          <section
            style={{
              background: cancellationState === 'CLOSED_DELIVERED' ? '#F0FDF4' : '#FFFBEB',
              border: `1px solid ${cancellationState === 'CLOSED_DELIVERED' ? '#BBF7D0' : '#FDE68A'}`,
              borderRadius: '16px',
              padding: '14px 18px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              color: cancellationState === 'CLOSED_DELIVERED' ? '#166534' : '#92400E',
            }}
            role="status"
          >
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: '0.9rem', lineHeight: 1.5 }}>
              <strong style={{ display: 'block', marginBottom: 2 }}>
                {cancellationState === 'PENDING_COURIER_CANCEL'
                  ? 'Cancellation in progress'
                  : cancellationState === 'CANCELLATION_STARTED'
                    ? 'Cancellation started'
                    : cancellationState === 'CLOSED_DELIVERED'
                      ? 'Cancellation closed — order delivered'
                      : 'Out for delivery'}
              </strong>
              <span>{cancellationMessage || cancellationBlockedReason}</span>
            </div>
          </section>
        )}

        {/* KICKCOINS & SCRATCH CARD */}
        {((order.coinsUsed && order.coinsUsed > 0) || order.scratchCard) && (
          <section
            style={{
              background: '#FFFBF5',
              border: '1px solid #F2DFC2',
              borderRadius: '16px',
              padding: '14px 18px',
              marginBottom: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <KickCoinIcon size={26} />
                <div>
                  <strong style={{ display: 'block', color: '#111C24', fontSize: '0.94rem' }}>KickCoins</strong>
                  {order.coinsUsed > 0 && (
                    <span style={{ fontSize: '0.82rem', color: '#15803D', fontWeight: 700 }}>
                      Used on this order: {formatCoinsLabel(order.coinsUsed)}
                    </span>
                  )}
                </div>
              </div>
              {order.scratchCard?.status === 'UNSCRATCHED' && (
                <button
                  type="button"
                  onClick={() => setActiveScratchCard(order.scratchCard)}
                  style={{
                    minHeight: 40,
                    padding: '8px 16px',
                    borderRadius: 12,
                    border: 'none',
                    background: '#F99205',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  Scratch card
                </button>
              )}
            </div>

            {order.scratchCard?.status === 'SCRATCHED' && order.scratchCard.coinsAmount !== null && (
              <div style={{ fontSize: '0.86rem', color: '#7C4A03', fontWeight: 600 }}>
                Received: <strong>{formatCoinsLabel(order.scratchCard.coinsAmount)}</strong>
                <div style={{ marginTop: 4, fontSize: '0.8rem', color: '#64748B' }}>
                  {order.scratchCard.coinStatus === 'USABLE'
                    ? 'Pending → Added → Ready to use ✓'
                    : order.scratchCard.coinStatus === 'LOCKED'
                      ? 'Pending → Added (locked during return window) → Ready to use'
                      : order.scratchCard.coinStatus === 'REVOKED'
                        ? 'Coins removed (order cancelled or returned)'
                        : order.scratchCard.coinStatus === 'EXPIRED'
                          ? 'Coins expired'
                          : 'Pending → Added after delivery → Ready to use'}
                </div>
              </div>
            )}

            {order.scratchCard?.status === 'REVOKED' && (
              <div style={{ fontSize: '0.84rem', color: '#991B1B', fontWeight: 600 }}>
                Scratch card and coins from this order were removed.
              </div>
            )}
            {order.scratchCard?.status === 'EXPIRED' && (
              <div style={{ fontSize: '0.84rem', color: '#64748B', fontWeight: 600 }}>
                Scratch card expired before it was opened.
              </div>
            )}
          </section>
        )}

        {/* 2. ORDERED ITEMS CARD */}
        <section className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <Package size={18} className={styles.sectionTitleIcon} />
              <h2 className={styles.sectionTitle}>
                Items in Order ({items.length} {items.length === 1 ? 'item' : 'items'})
              </h2>
            </div>
          </div>

          <div className={styles.itemsList}>
            {items.map((item: any, idx: number) => {
              const itemTotal = Number(item.totalPrice || (item.price * item.quantity) || 0);
              const unitPrice = Number(item.price || 0);
              const qty = Number(item.quantity || item.qty || 1);
              const itemSlug = item.productSlug || item.productId;
              const productUrl = itemSlug
                ? `/product/${itemSlug}${item.variantId ? `?variant=${item.variantId}` : ''}`
                : null;

              return (
                <div key={item.id || idx} className={styles.itemRow}>
                  {/* Product Thumbnail */}
                  <div className={styles.itemThumbWrap}>
                    {productUrl ? (
                      <Link href={productUrl} className={styles.itemThumbLink} aria-label={`View ${item.productName || 'product'}`}>
                        <SafeImage
                          src={item.imageUrl || item.image || ''}
                          productName={item.productName}
                          alt={item.productName || 'Ordered Item'}
                          width={72}
                          height={72}
                          className={styles.itemThumbImg}
                          style={{ objectFit: 'contain' }}
                        />
                      </Link>
                    ) : (
                      <SafeImage
                        src={item.imageUrl || item.image || ''}
                        productName={item.productName}
                        alt={item.productName || 'Ordered Item'}
                        width={72}
                        height={72}
                        className={styles.itemThumbImg}
                        style={{ objectFit: 'contain' }}
                      />
                    )}
                  </div>

                  {/* Product Details (Full unwrapped title, variant, brand) */}
                  <div className={styles.itemInfo}>
                    <div className={styles.itemBrandSeller}>
                      <span>Seller: {item.brand || 'KickAt Official'}</span>
                      <span className={styles.mfgDot}>•</span>
                      <span>Mfg: KickAt Pet Care Pvt Ltd</span>
                      <span className={styles.mfgDot}>•</span>
                      <span>Origin: India</span>
                    </div>

                    {productUrl ? (
                      <Link href={productUrl} className={styles.itemTitleLink}>
                        <h3 className={styles.itemTitle}>{item.productName || 'Pet Product'}</h3>
                      </Link>
                    ) : (
                      <h3 className={styles.itemTitle}>{item.productName || 'Pet Product'}</h3>
                    )}

                    {item.variantName && (
                      <div className={styles.itemVariant}>
                        <span className={styles.variantLabel}>Variant:</span>
                        <span className={styles.variantValue}>{item.variantName}</span>
                      </div>
                    )}

                    {/* Mobile Price & Qty Row */}
                    <div className={styles.itemPriceQtyMobile}>
                      <div className={styles.itemPriceCol}>
                        <span className={styles.itemPriceMain}>
                          ₹{itemTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        {qty > 1 && (
                          <span className={styles.itemUnitPrice}>
                            (₹{unitPrice.toLocaleString('en-IN')} × {qty})
                          </span>
                        )}
                      </div>
                      <span className={styles.itemQtyBadge}>Qty: {qty}</span>
                    </div>

                    {/* Product Actions (Review / Return) */}
                    {isDelivered && (
                      <div className={styles.itemActions}>
                        {isReturnAllowed ? (
                          <Link href={`/orders/${order.id}/return`} className={styles.itemActionBtn}>
                            <RotateCcw size={13} />
                            <span>Return / Replace</span>
                          </Link>
                        ) : latestReturn?.id ? (
                          <Link href={`/returns/${latestReturn.id}`} className={styles.itemActionBtn}>
                            <RotateCcw size={13} />
                            <span>View Return Status</span>
                          </Link>
                        ) : order.returnBlockedReason ? (
                          <span style={{ fontSize: '0.78rem', color: '#6b7280' }}>
                            {order.returnBlockedReason}
                          </span>
                        ) : null}
                        {item.productSlug && (
                          <Link href={`/product/${item.productSlug}#reviews`} className={styles.itemActionBtn}>
                            <Sparkles size={13} />
                            <span>Write Review</span>
                          </Link>
                        )}
                      </div>
                    )}
                    {isDelivered && isReturnAllowed && order.returnEligibleUntil && (
                      <div style={{ fontSize: '0.76rem', color: '#6b7280', marginTop: '4px' }}>
                        Eligible for {returnWindowDays}-day return until{' '}
                        {new Date(order.returnEligibleUntil).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    )}
                  </div>

                  {/* Desktop Price & Qty Block */}
                  <div className={styles.itemPriceQtyDesktop}>
                    <div className={styles.itemPriceCol}>
                      <span className={styles.itemPriceMain}>
                        ₹{itemTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      {qty > 1 && (
                        <span className={styles.itemUnitPrice}>
                          (₹{unitPrice.toLocaleString('en-IN')} × {qty})
                        </span>
                      )}
                    </div>
                    <span className={styles.itemQtyBadge}>Qty: {qty}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. TRACKING & LIFECYCLE HISTORY CARD */}
        <section className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <Clock size={18} className={styles.sectionTitleIcon} />
              <h2 className={styles.sectionTitle}>
                {isCancelled
                  ? 'Cancellation & Refund Flow'
                  : isReturned
                  ? 'Return, QC & Refund Flow'
                  : 'Tracking History'}
              </h2>
              <span className={`${styles.trackingStatusChip} ${
                isCancelled ? styles.trackingChipCancelled
                : isDelivered ? styles.trackingChipDelivered
                : styles.trackingChipActive
              }`}>
                {isCancelled ? <XCircle size={12} /> : isDelivered ? <CheckCircle2 size={12} /> : <Truck size={12} />}
                <span>{statusConfig.label}</span>
              </span>
            </div>
            {latestReturn?.id ? (
              <Link href={`/returns/${latestReturn.id}`} className={styles.topBtnSecondary} style={{ minHeight: 36, padding: '0 12px', fontSize: '0.82rem' }}>
                <ExternalLink size={13} />
                <span>Return Details</span>
              </Link>
            ) : (
              <Link href={`/orders/${order.id}/tracking`} className={styles.topBtnSecondary} style={{ minHeight: 36, padding: '0 12px', fontSize: '0.82rem' }}>
                <ExternalLink size={13} />
                <span>Full Tracking</span>
              </Link>
            )}
          </div>

          {/* Shipment Meta Info Panel */}
          <div className={styles.carrierPanel}>
            <div className={styles.carrierTopRow}>
              <div className={styles.carrierAwbGroup}>
                <div className={styles.carrierName}>
                  <Truck size={16} className={styles.carrierIcon} />
                  <span>{tracking?.courierPartner || order.courierPartner || 'Courier not assigned yet'}</span>
                </div>
                <div className={styles.awbWrap}>
                  <span className={styles.awbLabel}>AWB:</span>
                  <span className={styles.awbValue}>{fullAwb || 'Pending Assignment'}</span>
                  {fullAwb && (
                    <button
                      type="button"
                      className={`${styles.copyBtn} ${copiedField === 'AWB' ? styles.copied : ''}`}
                      onClick={() => copyToClipboard(fullAwb, 'AWB')}
                      aria-label="Copy AWB number"
                      title="Copy AWB tracking number"
                    >
                      {copiedField === 'AWB' ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  )}
                </div>
              </div>

              {tracking?.trackingUrl && (
                <a
                  href={tracking.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.carrierPortalBtn}
                  aria-label="Open carrier tracking portal"
                >
                  <span>Carrier Portal</span>
                  <ExternalLink size={13} />
                </a>
              )}
            </div>

            {/* Carrier Summary Details */}
            <div className={styles.carrierGrid}>
              <div className={styles.carrierGridItem}>
                <MapPin size={15} className={styles.carrierGridIcon} />
                <div className={styles.carrierGridText}>
                  <span className={styles.carrierGridLabel}>Current Location</span>
                  <span className={styles.carrierGridVal}>
                    {tracking?.location || (isDelivered ? [order.address?.city, order.address?.state].filter(Boolean).join(', ') : '') || 'Not available yet'}
                  </span>
                </div>
              </div>

              <div className={styles.carrierGridItem}>
                <Clock size={15} className={styles.carrierGridIcon} />
                <div className={styles.carrierGridText}>
                  <span className={styles.carrierGridLabel}>Last Updated</span>
                  <span className={styles.carrierGridVal}>
                    {tracking?.lastUpdated || order.updatedAt
                      ? new Date(tracking?.lastUpdated || order.updatedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : formattedDate}
                  </span>
                </div>
              </div>

              {(tracking?.estimatedDelivery || order.estimatedDelivery || order.deliveryDate) && (
                <div className={styles.carrierGridItem}>
                  <Calendar size={15} className={styles.carrierGridIcon} />
                  <div className={styles.carrierGridText}>
                    <span className={styles.carrierGridLabel}>
                      {isDelivered ? 'Delivered On' : 'Estimated Delivery'}
                    </span>
                    <span className={styles.carrierGridVal}>
                      {new Date(tracking?.estimatedDelivery || order.estimatedDelivery || order.deliveryDate).toLocaleDateString('en-IN', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Truthful empty state until the courier reports its first scan */}
          {!isCancelled && !isDelivered && tracking && !tracking.hasTrackingEvents && tracking.trackingMessage && (
            <p className={styles.timelineDescription}>{tracking.trackingMessage}</p>
          )}

          {/* Vertical Timeline */}
          <div className={styles.timelineList}>
            {timelineItems.map((step: any, idx: number) => {
              const isDone = Boolean(step.isCompleted);
              const isCurrent = Boolean(step.isCurrent);
              const isCancelledStep = step.stage === 'CANCELLED';
              const isLast = idx === timelineItems.length - 1;

              return (
                <div
                  key={idx}
                  className={`${styles.timelineRow} ${
                    isCancelledStep && isCurrent
                      ? styles.timelineRowCancelled
                      : isDone
                      ? styles.timelineRowCompleted
                      : styles.timelineRowUpcoming
                  }`}
                >
                  <div className={styles.timelineNodeCol}>
                    <div
                      className={`${styles.timelineDot} ${
                        isCancelledStep && isCurrent
                          ? styles.timelineDotCancelled
                          : isCurrent
                          ? styles.timelineDotActive
                          : !isDone
                          ? styles.timelineDotUpcoming
                          : styles.timelineDotDone
                      }`}
                    >
                      {getTimelineIcon(step.stage, isCancelled)}
                      {isCurrent && (
                        <span
                          className={`${styles.pulseBeacon} ${
                            isCancelledStep ? styles.pulseBeaconRed : ''
                          }`}
                        />
                      )}
                    </div>
                    {!isLast && (
                      <div
                        className={`${styles.timelineBar} ${
                          isCancelledStep
                            ? styles.timelineBarCancelled
                            : !isDone
                            ? styles.timelineBarUpcoming
                            : styles.timelineBarDone
                        }`}
                      />
                    )}
                  </div>

                  <div
                    className={`${styles.timelineBox} ${
                      isCancelledStep && isCurrent
                        ? styles.timelineBoxCancelled
                        : isCurrent
                        ? styles.timelineBoxActive
                        : !isDone
                        ? styles.timelineBoxUpcoming
                        : ''
                    }`}
                  >
                    <div className={styles.timelineBoxHead}>
                      <div className={styles.timelineTitleGroup}>
                        <span className={styles.timelineTitle}>{step.title}</span>
                        {isCurrent && (
                          <span
                            className={`${styles.statusPill} ${
                              isCancelledStep ? styles.statusPillRed : styles.statusPillOrange
                            }`}
                          >
                            Current Status
                          </span>
                        )}
                      </div>

                      {step.timestamp && (
                        <span className={styles.timelineTimestamp}>
                          {new Date(step.timestamp).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>

                    {step.location && (
                      <div className={styles.timelineLocation}>
                        <MapPin size={13} />
                        <span>{step.location}</span>
                      </div>
                    )}

                    {step.description && (
                      <p className={styles.timelineDescription}>{step.description}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. DETAILS GRID: Delivery Details (Left) + Financial Summary (Right) */}
        <div className={styles.detailsGrid}>
          
          {/* DELIVERY DETAILS CARD */}
          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionTitleGroup}>
                <MapPin size={18} className={styles.sectionTitleIcon} />
                <h2 className={styles.sectionTitle}>Delivery Details</h2>
              </div>
            </div>

            <div className={styles.deliveryDetailsList}>
              {/* Recipient */}
              <div className={styles.detailTile}>
                <div className={styles.tileIcon}>
                  <User size={16} />
                </div>
                <div className={styles.tileContent}>
                  <span className={styles.tileLabel}>Recipient Name</span>
                  <span className={styles.tileValue}>
                    {order.user?.name || order.address?.name || order.address?.fullName || 'Valued Customer'}
                  </span>
                </div>
              </div>

              {/* Full Address - Fully wraps and multi-line, NO truncation */}
              <div className={styles.detailTile}>
                <div className={styles.tileIcon}>
                  <MapPin size={16} />
                </div>
                <div className={styles.tileContent}>
                  <span className={styles.tileLabel}>Delivery Address</span>
                  <div className={styles.tileAddressBlock}>
                    {addressLines.map((line, lIdx) => (
                      <div key={lIdx} className={styles.addressLine}>
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Contact Phone */}
              <div className={styles.detailTile}>
                <div className={styles.tileIcon}>
                  <Phone size={16} />
                </div>
                <div className={styles.tileContent}>
                  <span className={styles.tileLabel}>Contact Phone</span>
                  <span className={styles.tileValue}>
                    {order.address?.phone || order.address?.phoneNumber || order.user?.phone || '+91 Not Provided'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* FINANCIAL SUMMARY CARD */}
          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionTitleGroup}>
                <CreditCard size={18} className={styles.sectionTitleIcon} />
                <h2 className={styles.sectionTitle}>Financial Summary</h2>
              </div>
              <span className={`${styles.payStatusBadge} ${payBadgeClass}`}>
                {payStatusLabel}
              </span>
            </div>

            <div className={styles.pricingBreakdown}>
              {/* Subtotal */}
              <div className={styles.priceRow}>
                <span className={styles.priceRowLabel}>Items Subtotal</span>
                <span className={styles.priceRowValue}>
                  ₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>

              {/* Delivery Fee */}
              <div className={styles.priceRow}>
                <span className={styles.priceRowLabel}>Delivery Fee</span>
                <span className={styles.priceRowValue}>
                  {isFreeDelivery ? (
                    <span className={styles.freeDeliveryText}>FREE</span>
                  ) : (
                    `+₹${deliveryFee.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  )}
                </span>
              </div>

              {/* Extra / COD Fee */}
              {extraFee > 0 && (
                <div className={styles.priceRow}>
                  <span className={styles.priceRowLabel}>{order.extraFeeName || 'Handling / COD Fee'}</span>
                  <span className={styles.priceRowValue}>
                    +₹{extraFee.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              )}

              {/* GST (shown only on legacy orders where GST was added on top) */}
              {hasExclusiveGst && (
                <div className={styles.priceRow}>
                  <span className={styles.priceRowLabel}>
                    GST {order.gstPercentage ? `(${order.gstPercentage}%)` : ''}
                  </span>
                  <span className={styles.priceRowValue}>
                    +₹{gstAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              )}

              {/* Coupon Discount */}
              {Number(order.couponDiscount ?? 0) > 0 && (
                <div className={styles.priceRow}>
                  <span className={styles.priceRowLabel} style={{ color: '#15803D', fontWeight: 700 }}>
                    Coupon {order.couponCode ? `(${order.couponCode})` : 'Discount'}
                  </span>
                  <span className={styles.discountRowValue}>
                    -₹{Number(order.couponDiscount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              )}

              {/* Discount */}
              {discountAmount > 0 && (
                <div className={styles.priceRow}>
                  <span className={styles.priceRowLabel}>Discount Savings</span>
                  <span className={styles.discountRowValue}>
                    -₹{discountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              )}

              {/* Highlighted Total Block */}
              <div className={styles.grandTotalBlock}>
                <div>
                  <div className={styles.grandTotalLabel}>Total Amount</div>
                  <div className={styles.taxInclusiveNote}>Inclusive of all taxes</div>
                </div>
                <div className={styles.grandTotalAmount}>
                  ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>

              {/* Invoice Action Buttons */}
              <div className={styles.invoiceActionsRow}>
                <Link href={`/orders/${order.id}/invoice`} className={styles.invoiceBtnSecondary}>
                  <FileText size={15} />
                  <span>View Invoice</span>
                </Link>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isDownloadingPdf}
                  className={styles.invoiceBtnPrimary}
                >
                  {isDownloadingPdf ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Downloading…</span>
                    </>
                  ) : (
                    <>
                      <Download size={15} />
                      <span>Download PDF</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

        </div>

      </div>

      {/* CANCEL ORDER MODAL */}
      <CancelOrderModal
        isOpen={showCancelModal}
        order={order}
        orderId={orderId}
        orderNumber={fullOrderNumber}
        reasons={cancellationReasons}
        onClose={() => setShowCancelModal(false)}
        onCompleted={handleCancelCompleted}
      />
      <ScratchCardModal
        isOpen={Boolean(activeScratchCard)}
        card={activeScratchCard}
        onClose={() => setActiveScratchCard(null)}
        onScratched={() => {
          void fetchOrderDetails();
        }}
      />
    </div>
  );
}
