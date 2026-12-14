"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  User,
  MapPin,
  Bone,
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Check,
  ShoppingBag,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authService, sanitizeIndianPhone } from '../../services/authService';
import { profileService, CreateAddressDto, CreatePetDto } from '../../services/profileService';
import { UseLocationButton } from '../../components/ui/UseLocationButton';
import { DetectedAddress } from '../../services/locationService';
import styles from './Onboarding.module.css';

export default function OnboardingPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, setUser } = useAuth();

  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [initialCheckDone, setInitialCheckDone] = useState(false);

  // Optional inline Phone OTP verification state (Step 1)
  const [isPhoneVerifiedLocal, setIsPhoneVerifiedLocal] = useState(false);
  const [showPhoneOtpBox, setShowPhoneOtpBox] = useState(false);
  const [phoneOtpCode, setPhoneOtpCode] = useState('');
  const [phoneOtpBusy, setPhoneOtpBusy] = useState(false);
  const [phoneOtpCooldown, setPhoneOtpCooldown] = useState(0);
  const [phoneOtpFeedback, setPhoneOtpFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form State with granular address fields and coordinates
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    gender: 'MALE' as 'MALE' | 'FEMALE' | 'PREFER_NOT_TO_SAY',
    dob: '',
    flatNo: '',
    buildingName: '',
    street: '',
    landmark: '',
    city: '',
    state: 'Maharashtra',
    pincode: '',
    addressType: 'HOME' as 'HOME' | 'WORK' | 'OTHER',
    latitude: null as number | null,
    longitude: null as number | null,
    petName: '',
    petType: 'DOG' as 'DOG' | 'CAT' | 'BIRD' | 'FISH' | 'RABBIT' | 'OTHER',
    petBreed: '',
    petAge: '',
    petGender: 'MALE' as 'MALE' | 'FEMALE' | 'PREFER_NOT_TO_SAY'
  });

  // Only check once on initial page entry whether the user already completed onboarding
  useEffect(() => {
    if (!isLoading && !initialCheckDone) {
      if (!isAuthenticated) {
        router.replace('/login');
        return;
      }

      const isProfileAlreadyComplete = Boolean(
        user?.isProfileComplete || user?.profileCompleted
      );

      if (isProfileAlreadyComplete) {
        router.replace('/account');
        return;
      }

      setInitialCheckDone(true);
    }
  }, [user, isAuthenticated, isLoading, router, initialCheckDone]);

  // Pre-fill user data from auth session
  useEffect(() => {
    if (user) {
      const nameParts = (user.name || '').trim().split(' ');
      setFormData(prev => ({
        ...prev,
        firstName: prev.firstName || nameParts[0] || '',
        lastName: prev.lastName || nameParts.slice(1).join(' ') || '',
        email: user.email || prev.email,
        phone: user.phone || prev.phone,
      }));
      if (user.phone && user.isPhoneVerified) {
        setIsPhoneVerifiedLocal(true);
      }
    }
  }, [user]);

  useEffect(() => {
    if (phoneOtpCooldown <= 0) return;
    const timer = setTimeout(() => setPhoneOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [phoneOtpCooldown]);

  const getNormalizedOptionalPhone = (raw: string): string | undefined => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    return sanitizeIndianPhone(trimmed) || trimmed.replace(/[\s-]/g, '');
  };

  const handleSendPhoneOtp = async () => {
    setErrorMessage(null);
    setPhoneOtpFeedback(null);
    const normalized = getNormalizedOptionalPhone(formData.phone);
    if (!normalized || !/^\+91[6-9]\d{9}$/.test(normalized)) {
      setPhoneOtpFeedback({ type: 'error', text: 'Enter a valid 10-digit Indian mobile number starting with 6-9.' });
      return;
    }

    setPhoneOtpBusy(true);
    try {
      await authService.sendUserMobileVerification(normalized);
      setShowPhoneOtpBox(true);
      setPhoneOtpCooldown(60);
      setPhoneOtpFeedback({ type: 'success', text: `OTP sent to ${normalized}.` });
    } catch (err: any) {
      setPhoneOtpFeedback({ type: 'error', text: err?.message || 'Failed to send verification OTP.' });
    } finally {
      setPhoneOtpBusy(false);
    }
  };

  const handleConfirmPhoneOtp = async () => {
    setPhoneOtpFeedback(null);
    const cleanOtp = phoneOtpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setPhoneOtpFeedback({ type: 'error', text: 'Please enter the 6-digit OTP code.' });
      return;
    }

    const normalized = getNormalizedOptionalPhone(formData.phone);
    if (!normalized || !/^\+91[6-9]\d{9}$/.test(normalized)) {
      setPhoneOtpFeedback({ type: 'error', text: 'Enter a valid 10-digit Indian mobile number.' });
      return;
    }

    setPhoneOtpBusy(true);
    try {
      const res: any = await authService.verifyUserMobile(cleanOtp, normalized);
      setIsPhoneVerifiedLocal(true);
      setShowPhoneOtpBox(false);
      setPhoneOtpCode('');
      setPhoneOtpFeedback({ type: 'success', text: 'Mobile number verified!' });
      setFormData((prev) => ({ ...prev, phone: normalized }));
      setUser((prev) =>
        prev
          ? {
              ...prev,
              ...(res?.user || {}),
              phone: normalized,
              isPhoneVerified: true,
            }
          : prev
      );
    } catch (err: any) {
      setPhoneOtpFeedback({ type: 'error', text: err?.message || 'Invalid or expired OTP.' });
    } finally {
      setPhoneOtpBusy(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'phone' && isPhoneVerifiedLocal) return;
    if (name === 'phone') {
      setPhoneOtpFeedback(null);
    }
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleNext = async () => {
    setErrorMessage(null);

    // STEP 1 VALIDATION (Local only)
    if (step === 1) {
      const trimmedFirst = formData.firstName.trim();
      const trimmedLast = formData.lastName.trim();

      if (!trimmedFirst) {
        setErrorMessage('Please enter your first name.');
        return;
      }

      const fullName = `${trimmedFirst} ${trimmedLast}`.trim();
      if (!/^[a-zA-Z\s]+$/.test(fullName)) {
        setErrorMessage('Name must contain only English letters and spaces.');
        return;
      }

      if (formData.phone.trim()) {
        const normalizedPhone = getNormalizedOptionalPhone(formData.phone);
        if (!normalizedPhone || !/^\+91[6-9]\d{9}$/.test(normalizedPhone)) {
          setErrorMessage('Please enter a valid 10-digit Indian mobile number starting with 6-9, or leave it blank.');
          return;
        }
      }

      if (formData.dob) {
        const birthDate = new Date(formData.dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
          age--;
        }
        if (age < 13) {
          setErrorMessage('You must be at least 13 years old.');
          return;
        }
      }

      setStep(2);
      return;
    }

    // STEP 2 VALIDATION (Local only)
    if (step === 2) {
      if (!formData.flatNo.trim()) {
        setErrorMessage('Please enter your Flat / House number.');
        return;
      }
      if (!formData.buildingName.trim()) {
        setErrorMessage('Please enter your Building / Society name.');
        return;
      }
      if (!formData.street.trim()) {
        setErrorMessage('Please enter your Street name or road.');
        return;
      }
      if (!formData.city.trim()) {
        setErrorMessage('Please enter your City.');
        return;
      }
      if (!formData.state.trim()) {
        setErrorMessage('Please enter your State.');
        return;
      }
      if (!formData.pincode.trim() || !/^\d{5,6}$/.test(formData.pincode.trim())) {
        setErrorMessage('Please enter a valid 5 or 6 digit Pincode.');
        return;
      }

      setStep(3);
      return;
    }

    // STEP 3: SUBMIT EVERYTHING AT ONCE
    if (step === 3) {
      if (!formData.petName.trim()) {
        setErrorMessage("Please enter your pet's name.");
        return;
      }

      setIsSubmitting(true);
      setErrorMessage(null);

      try {
        const fullName = `${formData.firstName.trim()} ${formData.lastName.trim()}`.trim();
        const houseFlatCombined = `${formData.flatNo.trim()}, ${formData.buildingName.trim()}`.trim();
        const streetCombined = formData.street.trim();
        const landmarkValue = formData.landmark.trim() || undefined;

        const addressObj: CreateAddressDto = {
          type: formData.addressType,
          houseFlat: houseFlatCombined,
          buildingStreet: streetCombined,
          landmark: landmarkValue,
          city: formData.city.trim(),
          state: formData.state.trim() || 'Maharashtra',
          pincode: formData.pincode.trim(),
          isDefault: true,
          deliveryInstructions: (formData.latitude !== null && formData.longitude !== null)
            ? `Geo: ${formData.latitude.toFixed(6)}, ${formData.longitude.toFixed(6)}`
            : undefined,
        };

        const petObj: CreatePetDto = {
          species: formData.petType,
          name: formData.petName.trim(),
          breed: formData.petBreed.trim() || undefined,
          age: formData.petAge ? Math.max(0, parseInt(formData.petAge, 10)) : 1,
          ageUnit: 'YEARS',
          gender: formData.petGender as any,
        };

        let refreshedUser: any = null;
        const normalizedPhone = getNormalizedOptionalPhone(formData.phone);

        try {
          // Unified profile creation in one shot via POST /profile
          const res: any = await profileService.createOrUpdateProfile({
            name: fullName,
            email: formData.email ? formData.email.trim() : undefined,
            phone: normalizedPhone,
            gender: formData.gender as any,
            dob: formData.dob || undefined,
            addresses: [addressObj],
            pets: [petObj],
          });
          refreshedUser = res?.profile?.user || res?.user || res;
        } catch (postErr: any) {
          console.warn('Unified POST /profile failed, executing graceful sequential fallback:', postErr);
          // Fallback sequential in case unified route hits validation or constraint
          await profileService.updateBasicProfile({
            name: fullName,
            email: formData.email ? formData.email.trim() : undefined,
            phone: normalizedPhone,
            gender: formData.gender as any,
            dob: formData.dob || undefined,
          });
          await profileService.addAddress(addressObj);
          await profileService.addPet(petObj);

          try {
            const profRes: any = await profileService.getProfile();
            refreshedUser = profRes?.profile?.user || profRes?.user;
          } catch {
            // non-blocking
          }
        }

        if (refreshedUser) {
          setUser(refreshedUser);
        }

        setStep(4);
      } catch (err: any) {
        console.error('Submit onboarding error:', err);
        setErrorMessage(err?.message || 'Failed to save profile details. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleBack = () => {
    setErrorMessage(null);
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const finishOnboarding = () => {
    router.push('/account');
  };

  const stepTitles = [
    { title: "Let's set up your profile", sub: "This helps us personalize your experience." },
    { title: "Where should we deliver?", sub: "Add your default delivery address for faster checkout." },
    { title: "Tell us about your pet", sub: "We'll tailor nutrition and toy recommendations for them." }
  ];

  return (
    <main className={styles.main}>
      <div className={styles.container}>
        {step < 4 && (
          <div className={styles.header}>
            <h1 className={styles.title}>{stepTitles[step - 1].title}</h1>
            <p className={styles.subtitle}>{stepTitles[step - 1].sub}</p>
          </div>
        )}

        {/* Stepper Progress Bar */}
        {step < 4 && (
          <div className={styles.progressContainer}>
            <div className={`${styles.stepWrapper} ${step >= 1 ? styles.active : ''} ${step > 1 ? styles.completed : ''}`}>
              <div className={styles.stepNumber}>
                {step > 1 ? <Check size={14} strokeWidth={3} /> : <User size={13} />}
              </div>
              <span className={styles.stepLabel}>Profile</span>
            </div>

            <div className={`${styles.stepDivider} ${step > 1 ? styles.completed : ''}`} />

            <div className={`${styles.stepWrapper} ${step >= 2 ? styles.active : ''} ${step > 2 ? styles.completed : ''}`}>
              <div className={styles.stepNumber}>
                {step > 2 ? <Check size={14} strokeWidth={3} /> : <MapPin size={13} />}
              </div>
              <span className={styles.stepLabel}>Address</span>
            </div>

            <div className={`${styles.stepDivider} ${step > 2 ? styles.completed : ''}`} />

            <div className={`${styles.stepWrapper} ${step >= 3 ? styles.active : ''}`}>
              <div className={styles.stepNumber}>
                <Bone size={13} />
              </div>
              <span className={styles.stepLabel}>Pet Info</span>
            </div>
          </div>
        )}

        {/* Form Body */}
        <div className={styles.formContent}>
          {errorMessage && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: '#FEE2E2',
                border: '1px solid #FCA5A5',
                color: '#991B1B',
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                fontSize: '0.85rem',
                marginBottom: '1rem',
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* STEP 1: Basic Profile */}
          {step === 1 && (
            <div>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>First Name</label>
                  <input 
                    type="text" 
                    name="firstName" 
                    value={formData.firstName} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="Enter your first name" 
                    disabled={isSubmitting}
                    required
                  />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Last Name</label>
                  <input 
                    type="text" 
                    name="lastName" 
                    value={formData.lastName} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="Enter your last name" 
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <label className={styles.label} style={{ marginBottom: 0 }}>Email Address</label>
                    {Boolean(user?.email && (user?.isEmailVerified ?? true)) && (
                      <span style={{ color: '#16A34A', fontSize: '11px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <ShieldCheck size={13} /> Verified
                      </span>
                    )}
                  </div>
                  <input 
                    type="email" 
                    name="email" 
                    value={formData.email} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="Enter your email address" 
                    disabled={isSubmitting || Boolean(user?.email && (user?.isEmailVerified ?? true))}
                    readOnly={Boolean(user?.email && (user?.isEmailVerified ?? true))}
                  />
                </div>
                <div className={styles.inputGroup}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <label className={styles.label} style={{ marginBottom: 0 }}>
                      Phone Number <span style={{ color: '#9CA3AF', fontWeight: 500, fontSize: '11px' }}>(Optional)</span>
                    </label>
                    {isPhoneVerifiedLocal ? (
                      <span style={{ color: '#16A34A', fontSize: '11px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <ShieldCheck size={13} /> Verified
                      </span>
                    ) : formData.phone.trim() ? (
                      <button
                        type="button"
                        onClick={handleSendPhoneOtp}
                        disabled={phoneOtpBusy || phoneOtpCooldown > 0}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: '#EA580C',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: phoneOtpBusy || phoneOtpCooldown > 0 ? 'not-allowed' : 'pointer',
                          textDecoration: 'underline',
                        }}
                      >
                        {phoneOtpCooldown > 0 ? `Resend in ${phoneOtpCooldown}s` : showPhoneOtpBox ? 'Resend OTP' : 'Verify via OTP'}
                      </button>
                    ) : null}
                  </div>
                  <input 
                    type="tel" 
                    name="phone" 
                    value={formData.phone} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="10-digit mobile number (optional)" 
                    disabled={isSubmitting || isPhoneVerifiedLocal}
                    readOnly={isPhoneVerifiedLocal}
                  />
                  {showPhoneOtpBox && !isPhoneVerifiedLocal && (
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', alignItems: 'center' }}>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={phoneOtpCode}
                        onChange={(e) => setPhoneOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6-digit OTP"
                        className={styles.input}
                        style={{ flex: 1, padding: '0.45rem 0.7rem', fontSize: '0.85rem' }}
                        disabled={phoneOtpBusy}
                      />
                      <button
                        type="button"
                        onClick={handleConfirmPhoneOtp}
                        disabled={phoneOtpBusy || phoneOtpCode.length !== 6}
                        style={{
                          background: '#F28C0F',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '0.48rem 0.85rem',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: phoneOtpBusy ? 'wait' : 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {phoneOtpBusy ? 'Verifying...' : 'Confirm'}
                      </button>
                    </div>
                  )}
                  {phoneOtpFeedback && (
                    <p
                      style={{
                        marginTop: '0.35rem',
                        fontSize: '11px',
                        fontWeight: 600,
                        color: phoneOtpFeedback.type === 'success' ? '#16A34A' : '#DC2626',
                      }}
                    >
                      {phoneOtpFeedback.text}
                    </p>
                  )}
                </div>
              </div>

              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Gender</label>
                  <select 
                    name="gender" 
                    value={formData.gender} 
                    onChange={handleChange} 
                    className={styles.input}
                    disabled={isSubmitting}
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  </select>
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Date of Birth</label>
                  <input 
                    type="date" 
                    name="dob" 
                    value={formData.dob} 
                    onChange={handleChange} 
                    className={styles.input} 
                    disabled={isSubmitting}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Address with Granular Separate Fields */}
          {step === 2 && (
            <div>
              <div style={{ marginBottom: '0.85rem' }}>
                <UseLocationButton 
                  onLocationDetected={(addr: DetectedAddress) => {
                    setFormData(prev => ({
                      ...prev,
                      pincode: addr.pincode || prev.pincode,
                      city: addr.city || prev.city,
                      state: addr.state || prev.state,
                      street: addr.street || prev.street,
                      landmark: addr.landmark || prev.landmark,
                      latitude: addr.latitude || prev.latitude,
                      longitude: addr.longitude || prev.longitude,
                    }));
                  }}
                />
              </div>

              {/* Row 1: Flat / House No. & Building / Society Name */}
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Flat / House No.</label>
                  <input 
                    type="text" 
                    name="flatNo" 
                    value={formData.flatNo} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="e.g. Flat 402 / House No. 12" 
                    disabled={isSubmitting}
                    required
                  />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Building / Society Name</label>
                  <input 
                    type="text" 
                    name="buildingName" 
                    value={formData.buildingName} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="e.g. Sunshine Heights" 
                    disabled={isSubmitting}
                    required
                  />
                </div>
              </div>

              {/* Row 2: Street Name & Landmark */}
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Street Name / Road</label>
                  <input 
                    type="text" 
                    name="street" 
                    value={formData.street} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="e.g. MG Road / Main Street" 
                    disabled={isSubmitting}
                    required
                  />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Landmark (Optional)</label>
                  <input 
                    type="text" 
                    name="landmark" 
                    value={formData.landmark} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="e.g. Near City Mall / Opposite Metro" 
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              {/* Row 3: City & State */}
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>City</label>
                  <input 
                    type="text" 
                    name="city" 
                    value={formData.city} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="Enter your city" 
                    disabled={isSubmitting}
                    required
                  />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>State</label>
                  <input 
                    type="text" 
                    name="state" 
                    value={formData.state} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="Enter your state" 
                    disabled={isSubmitting}
                    required
                  />
                </div>
              </div>

              {/* Row 4: Pincode & Address Type */}
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Pincode</label>
                  <input 
                    type="text" 
                    name="pincode" 
                    value={formData.pincode} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="Enter 6-digit pincode" 
                    maxLength={6}
                    disabled={isSubmitting}
                    required
                  />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Address Type</label>
                  <select 
                    name="addressType" 
                    value={formData.addressType} 
                    onChange={handleChange} 
                    className={styles.input}
                    disabled={isSubmitting}
                  >
                    <option value="HOME">Home</option>
                    <option value="WORK">Work / Office</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Pet Info */}
          {step === 3 && (
            <div>
              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Pet's Name</label>
                  <input 
                    type="text" 
                    name="petName" 
                    value={formData.petName} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="Enter your pet's name" 
                    disabled={isSubmitting}
                    required
                  />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Pet Type</label>
                  <select 
                    name="petType" 
                    value={formData.petType} 
                    onChange={handleChange} 
                    className={styles.input} 
                    disabled={isSubmitting}
                  >
                    <option value="DOG">Dog</option>
                    <option value="CAT">Cat</option>
                    <option value="BIRD">Bird</option>
                    <option value="FISH">Fish</option>
                    <option value="RABBIT">Rabbit</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Breed (Optional)</label>
                  <input 
                    type="text" 
                    name="petBreed" 
                    value={formData.petBreed} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="Enter breed (optional)" 
                    disabled={isSubmitting}
                  />
                </div>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Age (Years)</label>
                  <input 
                    type="number" 
                    name="petAge" 
                    value={formData.petAge} 
                    onChange={handleChange} 
                    className={styles.input} 
                    placeholder="Enter age in years" 
                    min="0"
                    max="30"
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className={styles.formRow}>
                <div className={styles.inputGroup}>
                  <label className={styles.label}>Pet Gender</label>
                  <select 
                    name="petGender" 
                    value={formData.petGender} 
                    onChange={handleChange} 
                    className={styles.input} 
                    disabled={isSubmitting}
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="PREFER_NOT_TO_SAY">Unknown / Other</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Success Screen */}
          {step === 4 && (
            <div className={styles.successContainer}>
              <div className={styles.successBadgeWrapper}>
                <div className={styles.successPulseRing} />
                <div className={styles.successIcon}>
                  <CheckCircle2 size={38} strokeWidth={2.5} />
                </div>
              </div>

              <h2 className={styles.successTitle}>
                Welcome to KickAt, {formData.firstName.trim() || user?.name?.split(' ')[0] || 'Friend'}! 🎉
              </h2>
              <p className={styles.successSubtitle}>
                Your profile is officially active. We&apos;ve saved your delivery preferences and tailored recommendations for {formData.petName.trim() || 'your pet'}.
              </p>

              {/* 3 Summary Badges */}
              <div className={styles.summaryGrid}>
                <div className={styles.summaryCard}>
                  <div className={styles.summaryIconBox} style={{ backgroundColor: '#FEF3C7', color: '#D97706' }}>
                    <Bone size={17} />
                  </div>
                  <div className={styles.summaryCardTitle}>Pet Profile</div>
                  <div className={styles.summaryCardValue}>
                    {formData.petName.trim() || 'Pet'} ({formData.petType.charAt(0) + formData.petType.slice(1).toLowerCase()})
                  </div>
                </div>

                <div className={styles.summaryCard}>
                  <div className={styles.summaryIconBox} style={{ backgroundColor: '#DBEAFE', color: '#2563EB' }}>
                    <MapPin size={17} />
                  </div>
                  <div className={styles.summaryCardTitle}>Default Delivery</div>
                  <div className={styles.summaryCardValue}>
                    {formData.city.trim() || 'Default'}, {formData.pincode.trim()}
                  </div>
                </div>

                <div className={styles.summaryCard}>
                  <div className={styles.summaryIconBox} style={{ backgroundColor: '#DCFCE7', color: '#16A34A' }}>
                    <ShieldCheck size={17} />
                  </div>
                  <div className={styles.summaryCardTitle}>Account Status</div>
                  <div className={styles.summaryCardValue}>
                    Verified Member
                  </div>
                </div>
              </div>

              {/* Perk Banner */}
              <div className={styles.perkBanner}>
                <Sparkles size={16} style={{ flexShrink: 0, color: '#D97706' }} />
                <span>Special Welcome Perk: Free delivery & personalized nutrition deals are waiting for you!</span>
              </div>

              {/* Action Buttons */}
              <div className={styles.actionGroup}>
                <button className={styles.btnPrimary} onClick={() => router.push('/shop')}>
                  <ShoppingBag size={17} />
                  <span>Start Shopping</span>
                </button>
                <button className={styles.btnSecondary} onClick={() => router.push('/account')}>
                  <span>Go to Account</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {step < 4 && (
          <div className={styles.footer}>
            {step === 1 ? (
              <button className={styles.btnBack} onClick={() => router.push('/')} disabled={isSubmitting}>
                Cancel
              </button>
            ) : (
              <button className={styles.btnBack} onClick={handleBack} disabled={isSubmitting}>
                Back
              </button>
            )}
            
            <button className={styles.btnNext} onClick={handleNext} disabled={isSubmitting}>
              {isSubmitting ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Loader2 size={16} className="animate-spin" /> Saving...
                </span>
              ) : (
                <>
                  <span>{step === 3 ? "Submit" : "Next"}</span>
                  {step === 3 ? <Check size={18} /> : <ChevronRight size={18} />}
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
