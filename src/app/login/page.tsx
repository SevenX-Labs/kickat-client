"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { safeRedirect } from '@/lib/safeRedirect';
import Image from "next/image";
import Link from "next/link";
import { 
  ArrowLeft, 
  Smartphone, 
  Loader2, 
  AlertCircle, 
  ShieldCheck, 
  Eye, 
  EyeOff, 
  Edit2,
  Lock
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { authService } from "@/services/authService";
import { OtpSuccessModal } from "@/components/common/OtpSuccessModal/OtpSuccessModal";
import styles from "./Login.module.css";
import { getUserFriendlyErrorMessage } from "@/lib/errors";

function LoginContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { sendMobileOtp, verifyMobileOtp, isAuthenticated, user } = useAuth();

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [isMasked, setIsMasked] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // If already authenticated and not showing success modal, redirect
  useEffect(() => {
    if (isAuthenticated && !isSuccessModalOpen) {
      const redirectTo = safeRedirect(searchParams.get("redirect"), "/");
      const isProfileComplete = Boolean(
        user?.isProfileComplete ||
        user?.profileCompleted ||
        (user?.name && (user?.email || user?.phone))
      );
      const redirectTarget = !isProfileComplete ? "/onboarding" : redirectTo;
      router.push(redirectTarget);
    }
  }, [isAuthenticated, isSuccessModalOpen, router, searchParams, user]);

  // Resend cooldown timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (resendCooldown > 0) {
      timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // Auto focus first OTP box when entering OTP step
  useEffect(() => {
    if (step === "otp") {
      const timer = setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [step]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneNumber.length < 10) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await sendMobileOtp(phoneNumber);
      setStep("otp");
      setOtpDigits(["", "", "", "", "", ""]);
      setResendCooldown(60);
    } catch (err: any) {
      setErrorMessage(getUserFriendlyErrorMessage(err, "Failed to send OTP. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await sendMobileOtp(phoneNumber);
      setResendCooldown(60);
      setOtpDigits(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (err: any) {
      setErrorMessage(getUserFriendlyErrorMessage(err, "Failed to resend OTP."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDigitChange = (index: number, value: string) => {
    const cleanDigits = value.replace(/\D/g, "");
    if (!cleanDigits) {
      const next = [...otpDigits];
      next[index] = "";
      setOtpDigits(next);
      return;
    }

    const lastChar = cleanDigits[cleanDigits.length - 1];
    const next = [...otpDigits];
    next[index] = lastChar;
    setOtpDigits(next);

    if (index < 5 && lastChar) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (!otpDigits[index] && index > 0) {
        const next = [...otpDigits];
        next[index - 1] = "";
        setOtpDigits(next);
        inputRefs.current[index - 1]?.focus();
      } else {
        const next = [...otpDigits];
        next[index] = "";
        setOtpDigits(next);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData("text");
    const clean = pasteData.replace(/\D/g, "").slice(0, 6);
    if (!clean) return;

    const next = ["", "", "", "", "", ""];
    clean.split("").forEach((ch, idx) => {
      if (idx < 6) next[idx] = ch;
    });
    setOtpDigits(next);

    const focusIdx = Math.min(clean.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const otpCode = otpDigits.join("");

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length < 6) {
      setErrorMessage("Please enter all 6 digits of the verification code.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await verifyMobileOtp(phoneNumber, otpCode);
      if (res.success) {
        setIsSuccessModalOpen(true);
        const redirectTo = safeRedirect(searchParams.get("redirect"), "/");

        const isProfileComplete = Boolean(
          res.user?.isProfileComplete ||
          res.user?.profileCompleted ||
          (res.user?.name && (res.user?.email || res.user?.phone))
        );
        const redirectTarget = (!isProfileComplete && res.isNewUser) ? "/onboarding" : redirectTo;

        // Show 2.5s animated success modal before navigating to destination
        setTimeout(() => {
          router.push(redirectTarget);
        }, 2500);
      }
    } catch (err: any) {
      setErrorMessage(getUserFriendlyErrorMessage(err, "Invalid OTP code. Please check and try again."));
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = () => {
    const googleLoginUrl = authService.getGoogleLoginUrl();
    window.location.href = googleLoginUrl;
  };

  const handleBackToPhone = () => {
    setStep("phone");
    setErrorMessage(null);
    setOtpDigits(["", "", "", "", "", ""]);
  };

  return (
    <div className={styles.loginPageWrapper}>
      {/* 2.5s Pop-up Modal on Successful OTP Verification */}
      <OtpSuccessModal
        isOpen={isSuccessModalOpen}
        phone={phoneNumber}
        title="Welcome to KickAt!"
        subtitle="You have successfully logged in. Redirecting to your destination..."
      />

      {/* Left Branding Section */}
      <div className={styles.brandingSection}>
        <div className={styles.brandingLogo}>
          <Image
            src="/logo-clean.png"
            alt="KickAt Logo"
            width={180}
            height={55}
            className={styles.brandLogoImage}
            priority
          />
        </div>

        <div className={styles.brandingContent}>
          <h2 className={styles.brandingHeading}>
            Everything your pet needs, delivered with care.
          </h2>
          <p className={styles.brandingText}>
            Join the KickAt family to unlock exclusive rewards, track your orders, and shop the finest pet essentials.
          </p>
        </div>

        <div className={styles.brandingQuote}>
          "Because they deserve nothing but the very best."
        </div>
      </div>

      {/* Back to Home Button */}
      <Link href="/" className={styles.homeBackLink} aria-label="Back to main home page">
        <ArrowLeft size={18} />
        <span>Back to Home</span>
      </Link>

      {/* Right Form Section */}
      <div className={styles.formSection}>
        <div className={styles.loginCard}>
          {step === "otp" && (
            <button
              type="button"
              className={styles.backBtn}
              onClick={handleBackToPhone}
              disabled={isSubmitting}
            >
              <ArrowLeft size={16} /> Back
            </button>
          )}

          <div className={styles.header}>
            <div className={styles.brandLogoWrapper}>
              <Image
                src="/logo-clean.png"
                alt="KickAt Logo"
                width={180}
                height={55}
                className={styles.brandLogoImage}
                priority
              />
            </div>
            <h1 className={styles.title}>Welcome Back</h1>
            <p className={styles.subtitle}>
              {step === "phone" ? (
                "Sign in to access your account, orders, and wishlist."
              ) : (
                <>
                  <span>Enter the 6-digit code sent to</span>
                  <span className={styles.phoneTargetBadge}>
                    <Smartphone size={13} />
                    <span>+91 {phoneNumber}</span>
                    <button
                      type="button"
                      onClick={handleBackToPhone}
                      className={styles.phoneChangeLink}
                      title="Change phone number"
                    >
                      <Edit2 size={11} /> Change
                    </button>
                  </span>
                </>
              )}
            </p>
          </div>

          {errorMessage && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: '#FEE2E2',
                border: '1px solid #FCA5A5',
                color: '#991B1B',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                fontSize: '0.875rem',
                marginBottom: '1.25rem',
              }}
            >
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          {step === "phone" ? (
            <>
              <button className={styles.googleBtn} onClick={handleGoogleLogin} type="button">
                <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Continue with Google
              </button>

              <div className={styles.divider}>
                <span className={styles.dividerText}>or continue with</span>
              </div>

              <form onSubmit={handleSendOtp}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>Mobile Number</label>
                  <div className={styles.inputWrapper}>
                    <span className={styles.prefix}>+91</span>
                    <input
                      type="tel"
                      className={styles.input}
                      placeholder="Enter your 10-digit mobile number"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      maxLength={10}
                      disabled={isSubmitting}
                      required
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className={styles.primaryBtn}
                  disabled={phoneNumber.length < 10 || isSubmitting}
                >
                  {isSubmitting ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Loader2 size={18} className="animate-spin" />
                      Sending OTP...
                    </span>
                  ) : (
                    "Send OTP"
                  )}
                </button>
              </form>
            </>
          ) : (
            <form onSubmit={handleVerifyOtp}>
              <div className={styles.otpSection}>
                <div className={styles.otpHeaderRow}>
                  <label className={styles.otpLabel}>One Time Password (OTP)</label>
                  <button
                    type="button"
                    onClick={() => setIsMasked(!isMasked)}
                    className={styles.otpMaskToggleBtn}
                    aria-label={isMasked ? "Show OTP numbers" : "Mask OTP with dots"}
                  >
                    {isMasked ? (
                      <>
                        <Eye size={13} />
                        <span>Show OTP</span>
                      </>
                    ) : (
                      <>
                        <EyeOff size={13} />
                        <span>Hide OTP</span>
                      </>
                    )}
                  </button>
                </div>

                <div className={styles.otpBoxesGrid}>
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        inputRefs.current[index] = el;
                      }}
                      type={isMasked ? "password" : "text"}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      onPaste={handlePaste}
                      className={`${styles.otpBox} ${isMasked ? styles.otpBoxMasked : ''} ${digit ? styles.otpBoxFilled : ''}`}
                      disabled={isSubmitting}
                      required
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className={styles.primaryBtn}
                disabled={otpCode.length < 6 || isSubmitting}
              >
                {isSubmitting ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Loader2 size={18} className="animate-spin" />
                    Verifying...
                  </span>
                ) : (
                  "Verify & Login"
                )}
              </button>

              <div style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.9rem', color: '#666' }}>
                Didn't receive code?{' '}
                <button
                  type="button"
                  onClick={handleResendOtp}
                  className={styles.resendBtn}
                  disabled={resendCooldown > 0 || isSubmitting}
                  style={{
                    opacity: resendCooldown > 0 ? 0.6 : 1,
                    cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
                  }}
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          <div className={styles.footer}>
            By continuing, you agree to KickAt's <Link href="/terms" className={styles.link}>Terms</Link> and <Link href="/privacy" className={styles.link}>Privacy Policy</Link>.
          </div>

          <div className={styles.trustMicrocopy}>
            <ShieldCheck size={14} />
            <span>Secure sign-in with Google or OTP</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div style={{ padding: '100px', textAlign: 'center' }}>Loading...</div>}>
      <LoginContent />
    </Suspense>
  );
}
