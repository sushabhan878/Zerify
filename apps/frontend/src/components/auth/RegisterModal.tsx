'use client';

import { cachedFetch as fetch } from '@/lib/cached-fetch';
import React, { useState, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import RegisterProgressHeader from './subcomponents/RegisterProgressHeader';
import RegisterRoleStep from './subcomponents/RegisterRoleStep';
import RegisterCredentialsStep from './subcomponents/RegisterCredentialsStep';
import RegisterBrandStep from './subcomponents/RegisterBrandStep';
import RegisterInfluencerStep from './subcomponents/RegisterInfluencerStep';
import RegisterSuccessScreen from './subcomponents/RegisterSuccessScreen';
import { isPublicEmail } from '@/lib/email-validator';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { authenticateWithGoogle } from '@/lib/google-auth';

interface RegisterModalProps {
  step?: 1 | 2 | 3 | 4;
  setStep?: React.Dispatch<React.SetStateAction<1 | 2 | 3 | 4>>;
  onStepChange?: (step: 1 | 2 | 3 | 4) => void;
}

export default function RegisterModal({
  step: externalStep,
  setStep: externalSetStep,
  onStepChange,
}: RegisterModalProps = {}) {
  const router = useRouter();
  const { toastSuccess } = useToast();
  const [internalStep, setInternalStep] = useState<1 | 2 | 3 | 4>(1);
  const step = externalStep !== undefined ? externalStep : internalStep;

  const setStep = (newStepAction: 1 | 2 | 3 | 4 | ((prev: 1 | 2 | 3 | 4) => 1 | 2 | 3 | 4)) => {
    const nextStep = typeof newStepAction === 'function' ? newStepAction(step) : newStepAction;
    if (externalSetStep) {
      externalSetStep(nextStep);
    } else {
      setInternalStep(nextStep);
    }
    if (onStepChange) {
      onStepChange(nextStep);
    }
  };

  const [role, setRole] = useState<'BRAND' | 'INFLUENCER'>('INFLUENCER');

  // Auth Credentials
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [verificationToken, setVerificationToken] = useState<string | undefined>(undefined);

  const [currency, setCurrency] = useState<string>('INR');

  // Brand fields
  const [companyName, setCompanyName] = useState('');
  const [website, setWebsite] = useState('');
  const [budget, setBudget] = useState(500000);

  // Influencer fields
  const [handle, setHandle] = useState('');
  const [platform, setPlatform] = useState('Instagram');
  const [category, setCategory] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [pricePerReel, setPricePerReel] = useState(20000);
  const [gender, setGender] = useState('Prefer not to say');
  const [openToAffiliate, setOpenToAffiliate] = useState(false);
  const [openToUgc, setOpenToUgc] = useState(false);
  const [contactInfo, setContactInfo] = useState('');
  const [pricingRange, setPricingRange] = useState('₹10,000 - ₹50,000');

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Check URL query parameters if redirected from Login Google flow
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const gEmail = params.get('googleEmail');
      const gName = params.get('googleName');
      if (gEmail) {
        setEmail(gEmail);
      }
      if (gName) {
        setFullName(gName);
        setHandle(`@${gName.toLowerCase().replace(/[^a-z0-9_]/g, '')}`);
      }
    }
  }, []);

  const handleSelectRole = (selectedRole: 'BRAND' | 'INFLUENCER') => {
    setRole(selectedRole);
    setEmailVerified(false);
    setVerificationToken(undefined);
    setErrorMessage('');
    setStep(2);
  };

  const handleStep2Submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }

    if (role === 'BRAND' && isPublicEmail(email)) {
      setErrorMessage('Brands must register with an official business email (e.g. name@company.com). Public domains like @gmail.com or @yahoo.com are not permitted.');
      return;
    }

    if (!emailVerified) {
      setErrorMessage('Please verify your email address with the 6-digit verification code before proceeding.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    if (!handle) setHandle(`@${fullName.toLowerCase().replace(/\s+/g, '') || 'creator'}`);

    setStep(3);
  };

  const handleGoogleRegister = async () => {
    setErrorMessage('');
    setGoogleLoading(true);

    try {
      const res = await authenticateWithGoogle({ role, action: 'register' });
      if (!res.success && res.error) {
        setErrorMessage(res.error);
        return;
      }

      if (res.accessToken) {
        localStorage.setItem('zerify_token', res.accessToken);
        document.cookie = `zerify_token=${res.accessToken}; path=/; max-age=604800; SameSite=Lax`;
        if (res.user) {
          localStorage.setItem('zerify_user', JSON.stringify(res.user));
        }
        localStorage.setItem('zerify_preferred_currency', currency);
        window.dispatchEvent(new Event('zerify_auth_change'));

        toastSuccess(
          res.isNewUser
            ? 'Account created successfully with Google! Redirecting...'
            : 'Signed in with Google! Redirecting...',
          'Google Authentication'
        );

        setStep(4);
        setTimeout(() => {
          router.replace('/dashboard');
        }, 1500);
        return;
      }

      if (res.googleProfile) {
        if (res.googleProfile.email) setEmail(res.googleProfile.email);
        if (res.googleProfile.name) {
          setFullName(res.googleProfile.name);
          setHandle(`@${res.googleProfile.name.toLowerCase().replace(/[^a-z0-9_]/g, '')}`);
        }
        setStep(3);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Google registration failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
      const endpoint = role === 'BRAND' ? `${apiUrl}/auth/brand/register` : `${apiUrl}/auth/influencer/register`;

      const payload =
        role === 'BRAND'
          ? {
            email,
            password,
            name: fullName,
            companyName: companyName || fullName || 'My Brand',
            website: website || undefined,
            currency,
            budget,
          }
          : {
            email,
            password,
            name: fullName,
            handle: handle.startsWith('@') ? handle : `@${handle}`,
            platform,
            category: selectedCategories[0] || 'General',
            niches: selectedCategories,
            gender,
            openToAffiliate,
            openToUgc,
            contactInfo: contactInfo || undefined,
            pricingRange,
            currency,
            minPricePerReel: pricePerReel,
          };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, verificationToken }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const errorText = Array.isArray(data.message) ? data.message.join(', ') : data.message;
        throw new Error(errorText || 'Registration failed. Please check your credentials.');
      }

      if (data.accessToken) {
        localStorage.setItem('zerify_token', data.accessToken);
        document.cookie = `zerify_token=${data.accessToken}; path=/; max-age=604800; SameSite=Lax`;
      }
      if (data.user) {
        localStorage.setItem('zerify_user', JSON.stringify(data.user));
      }
      localStorage.setItem('zerify_preferred_currency', currency);

      window.dispatchEvent(new Event('zerify_auth_change'));
      toastSuccess('Account created successfully! Redirecting to your dashboard...', 'Welcome to Zerify');
      setStep(4);
      setTimeout(() => {
        router.replace('/dashboard');
      }, 1800);
    } catch (err: any) {
      setErrorMessage(err.message || 'Registration failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`relative w-full mx-auto p-1 transition-all duration-300 ${step === 1 ? 'max-w-3xl sm:max-w-4xl' : 'max-w-lg'}`}>
      {/* Main Glassmorphic Card Container */}
      <div className="relative rounded-3xl bg-slate-900/90 light:bg-white border border-white/10 light:border-slate-200/90 backdrop-blur-2xl p-6 sm:p-9 shadow-2xl light:shadow-xl overflow-hidden transition-all duration-300 auth-card">
        <RegisterProgressHeader step={step} />

        <AnimatePresence mode="wait">
          {step === 1 && <RegisterRoleStep role={role} onSelectRole={handleSelectRole} />}

          {step === 2 && (
            <RegisterCredentialsStep
              role={role}
              companyName={companyName}
              setCompanyName={setCompanyName}
              fullName={fullName}
              setFullName={setFullName}
              email={email}
              setEmail={setEmail}
              password={password}
              setPassword={setPassword}
              emailVerified={emailVerified}
              setEmailVerified={setEmailVerified}
              onVerificationTokenChange={setVerificationToken}
              errorMessage={errorMessage}
              onSubmit={handleStep2Submit}
              onBack={() => setStep(1)}
              onGoogleRegister={handleGoogleRegister}
              googleLoading={googleLoading}
            />
          )}

          {step === 3 && role === 'BRAND' && (
            <RegisterBrandStep
              companyName={companyName}
              setCompanyName={setCompanyName}
              website={website}
              setWebsite={setWebsite}
              budget={budget}
              setBudget={setBudget}
              currency={currency}
              setCurrency={setCurrency}
              loading={loading}
              errorMessage={errorMessage}
              onSubmit={handleCompleteRegistration}
              onBack={() => setStep(2)}
            />
          )}

          {step === 3 && role === 'INFLUENCER' && (
            <RegisterInfluencerStep
              selectedCategories={selectedCategories}
              setSelectedCategories={setSelectedCategories}
              pricePerReel={pricePerReel}
              setPricePerReel={setPricePerReel}
              currency={currency}
              setCurrency={setCurrency}
              loading={loading}
              errorMessage={errorMessage}
              onSubmit={handleCompleteRegistration}
              onBack={() => setStep(2)}
            />
          )}

          {step === 4 && <RegisterSuccessScreen role={role} />}
        </AnimatePresence>
      </div>
    </div>
  );
}
