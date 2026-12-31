"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Info, Loader2, X } from "lucide-react";
import {
  CancellationReasonOption,
  MAX_REASON_NOTE_LENGTH,
  getCancellationInfoMessage,
  getCancellationMode,
  getDefaultReasonCode,
  normalizeCancellationReasons,
  reasonRequiresNote,
  validateCancellationSelection,
} from "@/lib/cancellation";
import { orderService } from "@/services/orderService";
import { dispatchKickCoinsUpdated } from "@/services/kickcoinsService";
import { getUserFriendlyErrorMessage } from "@/lib/errors";

export interface CancelOrderModalProps {
  isOpen: boolean;
  order: any | null;
  orderId: string;
  orderNumber?: string;
  reasons?: CancellationReasonOption[];
  onClose: () => void;
  /** Called immediately after the server responds so callers refresh order data straight away. */
  onCompleted: (result: {
    message: string;
    tone: "success" | "info" | "error";
    response?: any;
  }) => Promise<void> | void;
}

export default function CancelOrderModal({
  isOpen,
  order,
  orderId,
  orderNumber,
  reasons,
  onClose,
  onCompleted,
}: CancelOrderModalProps) {
  const normalizedReasons = normalizeCancellationReasons(
    reasons && reasons.length > 0 ? reasons : order?.cancellationReasons,
  );
  const [selectedReason, setSelectedReason] = useState("");
  const [reasonNote, setReasonNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedReason(getDefaultReasonCode(normalizedReasons));
      setReasonNote("");
      setError(null);
      setSubmitting(false);
      submittingRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, orderId]);

  if (!isOpen || !order) return null;

  const mode = getCancellationMode(order);
  const isInTransit = mode === "START_CANCELLATION";
  const infoMessage = getCancellationInfoMessage(order);
  const noteRequired = reasonRequiresNote(normalizedReasons, selectedReason);
  const isCod = String(order.paymentMethod || "").toUpperCase() === "COD";
  const amount = Number(order.grandTotal ?? order.total ?? 0);
  const amountLabel = `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: amount % 1 ? 2 : 0,
    maximumFractionDigits: amount % 1 ? 2 : 0,
  })}`;

  const hasOrderCoins = Boolean(order.scratchCard && order.scratchCard.status !== "REVOKED");
  const fallbackInfo = isInTransit
    ? isCod
      ? "Cancellation starts a return request with the courier with no cancellation fee. No online refund is needed for Cash on Delivery. If the courier still comes, please refuse it."
      : `Cancellation starts a return request with the courier with no cancellation fee. Your refund of ${amountLabel} will begin when the parcel returns to us. If the courier still comes, please refuse it.`
    : isCod
      ? "Your order has not been picked up yet. It will be cancelled with no cancellation fee and no payment will be charged."
      : `Your order has not been picked up yet. It will be cancelled with no cancellation fee, and your refund of ${amountLabel} will be initiated once the courier confirms.`;
  const coinsRemovalNote = hasOrderCoins
    ? " Any KickCoins or scratch card from this order will be removed."
    : "";

  const handleConfirm = async () => {
    if (submittingRef.current) return;

    const validation = validateCancellationSelection({
      reasons: normalizedReasons,
      code: selectedReason,
      note: reasonNote,
    });
    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const res = await orderService.cancelOrder(
        orderId,
        validation.payload.reason,
        validation.payload.reasonOther,
      );
      if (res && res.success) {
        const message =
          res.message ||
          (res.cancellationStarted
            ? "Cancellation started."
            : res.pending
              ? "Cancellation is being processed."
              : "Order cancelled.");
        const tone =
          res.cancellationStarted || res.pending ? "info" : "success";
        dispatchKickCoinsUpdated();
        await onCompleted({ message, tone, response: res });
        onClose();
      } else {
        setError(
          getUserFriendlyErrorMessage(
            res?.message,
            "Unable to cancel this order right now. Please try again.",
          ),
        );
      }
    } catch (err: any) {
      const msg = getUserFriendlyErrorMessage(
        err,
        "Unable to cancel this order right now. Please refresh and try again.",
      );
      setError(msg);
      // Refresh order data right away in case the parcel just moved (picked up / OFD / delivered).
      await onCompleted({ message: msg, tone: "error" });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const displayOrderNumber = orderNumber || order.orderNumber || order.id || orderId;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(26, 22, 18, 0.62)",
        backdropFilter: "blur(4px)",
        zIndex: 10000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={() => {
        if (!submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isInTransit ? "Start order cancellation" : "Cancel order"}
    >
      <div
        style={{
          background: "#FFFFFF",
          borderRadius: "20px",
          maxWidth: "500px",
          width: "100%",
          padding: "24px",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.25)",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "50%",
                background: isInTransit ? "#FEF3C7" : "#FEE2E2",
                color: isInTransit ? "#B45309" : "#DC2626",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <AlertCircle size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: "1.12rem", fontWeight: 700, margin: 0, color: "#1A1612" }}>
                {isInTransit ? "Start Cancellation" : "Cancel Order"} #{displayOrderNumber}
              </h3>
              <p style={{ fontSize: "0.82rem", color: "#6B6157", margin: "2px 0 0" }}>
                No cancellation fee applies.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close cancel dialog"
            style={{
              background: "#F5F2EC",
              border: "none",
              borderRadius: "50%",
              width: "32px",
              height: "32px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: submitting ? "not-allowed" : "pointer",
              flexShrink: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Clear preview of what happens and when the refund starts */}
        <div
          style={{
            background: isInTransit ? "#FFFBEB" : "#F8FAFC",
            border: `1px solid ${isInTransit ? "#FDE68A" : "#E2E8F0"}`,
            borderRadius: "12px",
            padding: "12px 14px",
            display: "flex",
            gap: "10px",
            alignItems: "flex-start",
            color: isInTransit ? "#92400E" : "#334155",
            fontSize: "0.86rem",
            lineHeight: 1.5,
          }}
        >
          <Info size={16} style={{ marginTop: "2px", flexShrink: 0 }} />
          <div>
            <p style={{ margin: 0, fontWeight: 600 }}>
              {isInTransit ? "What happens next" : "Cancellation & refund timing"}
            </p>
            <p style={{ margin: "4px 0 0" }}>{infoMessage || fallbackInfo}{coinsRemovalNote}</p>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <label
            htmlFor="kickat-cancel-reason"
            style={{ fontSize: "0.85rem", fontWeight: 600, color: "#2A241E" }}
          >
            Please select a reason:
          </label>
          <select
            id="kickat-cancel-reason"
            value={selectedReason}
            disabled={submitting || normalizedReasons.length === 0}
            onChange={(e) => {
              setSelectedReason(e.target.value);
              setError(null);
            }}
            style={{
              padding: "10px 14px",
              borderRadius: "10px",
              border: "1px solid #D6D1C7",
              fontSize: "0.9rem",
              outline: "none",
              background: "#FAF7F2",
              color: "#1A1612",
            }}
          >
            {normalizedReasons.length === 0 ? (
              <option value="">No reasons available — refresh page</option>
            ) : (
              normalizedReasons.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))
            )}
          </select>

          {noteRequired && (
            <textarea
              placeholder="Please describe your reason..."
              value={reasonNote}
              disabled={submitting}
              onChange={(e) => {
                setReasonNote(e.target.value.slice(0, MAX_REASON_NOTE_LENGTH));
                setError(null);
              }}
              maxLength={MAX_REASON_NOTE_LENGTH}
              style={{
                marginTop: "4px",
                padding: "10px 14px",
                borderRadius: "10px",
                border: "1px solid #D6D1C7",
                fontSize: "0.86rem",
                outline: "none",
                minHeight: "74px",
                resize: "vertical",
              }}
            />
          )}

          {error && (
            <div
              role="alert"
              style={{
                background: "#FEF2F2",
                border: "1px solid #FECACA",
                color: "#B91C1C",
                borderRadius: "10px",
                padding: "10px 12px",
                fontSize: "0.84rem",
                fontWeight: 500,
              }}
            >
              {error}
            </div>
          )}
        </div>

        <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "4px" }}>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            style={{
              padding: "10px 18px",
              borderRadius: "10px",
              border: "1px solid #D6D1C7",
              background: "#FFFFFF",
              color: "#333",
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: submitting ? "not-allowed" : "pointer",
            }}
          >
            Keep Order
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting || !selectedReason}
            style={{
              padding: "10px 20px",
              borderRadius: "10px",
              border: "none",
              background: isInTransit ? "#D97706" : "#DC2626",
              color: "#FFFFFF",
              fontWeight: 700,
              fontSize: "0.88rem",
              cursor: submitting || !selectedReason ? "not-allowed" : "pointer",
              opacity: submitting || !selectedReason ? 0.7 : 1,
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            {submitting ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>{isInTransit ? "Starting..." : "Cancelling..."}</span>
              </>
            ) : (
              <span>{isInTransit ? "Start Cancellation" : "Confirm Cancel"}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
