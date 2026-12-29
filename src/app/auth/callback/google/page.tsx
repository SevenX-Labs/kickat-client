"use client";

import React, { useEffect, useRef, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { Loader2, CheckCircle2, AlertCircle, ShieldCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../../../../context/AuthContext';
import { authService } from '@/services/authService';
import { safeRedirect } from '@/lib/safeRedirect';
import { OtpSuccessModal } from '@/components/common/OtpSuccessModal/OtpSuccessModal';
import styles from './GoogleCallback.module.css';
import { ERROR_MESSAGES, getErrorStatus, getUserFriendlyErrorMessage } from '@/lib/errors';

function GoogleCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginWithToken } = useAuth();
  
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<any>(null);

  const isProcessingRef = useRef(false);

  useEffect(() => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;

    const handleAuth = async () => {
      const isNewUserStr = searchParams.get('isNewUser');
      const errorParam = searchParams.get('error');

      if (errorParam) {
        setStatus('error');
        // Never the text from the address bar: it is a code, or anything a link's author wrote
        setErrorMessage(ERROR_MESSAGES.google);
        setTimeout(() => {
          router.replace('/login?error=' + encodeURIComponent(ERROR_MESSAGES.google));
        }, 2000);
        return;
      }

      try {
        // The API set the HttpOnly refresh cookie before redirecting here. A token
        // in the URL is ignored: it could sign the visitor in to someone else's account.
        const res = await authService.refreshToken();
        const user = await loginWithToken(res.accessToken, res.user);
        setAuthUser(user);
        setStatus('success');

        const isProfileComplete = Boolean(
          user?.isProfileComplete ||
          user?.profileCompleted
        );

        const targetRedirect = safeRedirect(searchParams.get('redirect'), '/account');

        setTimeout(() => {
          if (!isProfileComplete && isNewUserStr === 'true') {
            router.replace('/onboarding');
          } else {
            router.replace(targetRedirect);
          }
        }, 2000);
      } catch (err: any) {
        const msg = getErrorStatus(err) === 401 ? ERROR_MESSAGES.google : getUserFriendlyErrorMessage(err, ERROR_MESSAGES.google);
        setStatus('error');
        setErrorMessage(msg);
        setTimeout(() => {
          router.replace('/login?error=' + encodeURIComponent(msg));
        }, 2500);
      }
    };

    handleAuth();
  }, [searchParams, loginWithToken, router]);

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.ambientOrb1} />
      <div className={styles.ambientOrb2} />

      <OtpSuccessModal
        isOpen={status === 'success'}
        userName={authUser?.name}
        title="Login Successful!"
      />

      <div className={styles.glassCard}>
        <Link href="/" className={styles.logoWrapper}>
          <Image
            src="/logo-clean.png"
            alt="KickAt Logo"
            width={150}
            height={55}
            className={styles.logoImage}
            priority
          />
        </Link>

        {status === 'loading' && (
          <div>
            <div className={`${styles.iconBadge} ${styles.loadingBadge}`}>
              <Loader2 size={32} className={styles.spinner} />
            </div>
            <h2 className={styles.title}>
              Authenticating with Google...
            </h2>
            <p className={styles.subtitle}>
              Connecting your account securely. Please wait a moment.
            </p>
            <div className={styles.progressBarTrack}>
              <div className={styles.progressBarFill} />
            </div>
          </div>
        )}

        {status === 'success' && (
          <div>
            <div className={`${styles.iconBadge} ${styles.successBadge}`}>
              <CheckCircle2 size={36} />
            </div>
            <h2 className={styles.title}>
              Google Sign-In Successful!
            </h2>
            <p className={styles.subtitle}>
              Redirecting you to KickAt...
            </p>
            <div className={styles.progressBarTrack}>
              <div className={styles.progressBarFillSuccess} />
            </div>
          </div>
        )}

        {status === 'error' && (
          <div>
            <div className={`${styles.iconBadge} ${styles.errorBadge}`}>
              <AlertCircle size={36} />
            </div>
            <h2 className={styles.title}>
              Authentication Failed
            </h2>
            <p className={styles.subtitle} style={{ color: '#DC2626' }}>
              {errorMessage || 'Something went wrong.'}
            </p>
            <Link href="/login" className={styles.errorActionBtn}>
              <span>Return to Login</span>
              <ArrowRight size={18} />
            </Link>
          </div>
        )}

        <div className={styles.securityBadge}>
          <ShieldCheck size={14} style={{ color: '#F59E0B' }} />
          <span>256-bit SSL Secure Authentication</span>
        </div>
      </div>
    </div>
  );
}

export default function GoogleCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className={styles.pageWrapper}>
          <div className={styles.glassCard}>
            <div className={`${styles.iconBadge} ${styles.loadingBadge}`}>
              <Loader2 size={32} className={styles.spinner} />
            </div>
            <h2 className={styles.title}>Loading...</h2>
          </div>
        </div>
      }
    >
      <GoogleCallbackContent />
    </Suspense>
  );
}
