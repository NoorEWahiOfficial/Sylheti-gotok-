import React, { useState } from 'react';
import { X, ShieldCheck, KeyRound, UserPlus, LogIn, Crown } from 'lucide-react';
import { apiRequest, getDeviceKey, setAuthToken } from '../lib/api';
import type { AuthUser, Language, RegistrationType } from '../lib/types';
import { BrandLogo } from './BrandMark';

interface AuthModalProps {
  mode: 'login' | 'register' | 'owner-setup' | 'reset';
  initialRegType?: RegistrationType;
  language: Language;
  ownerExists: boolean;
  googleSignInEnabled?: boolean;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
  onModeChange: (mode: 'login' | 'register' | 'owner-setup' | 'reset') => void;
}

export function AuthModal({
  mode,
  initialRegType = 'bride',
  language,
  ownerExists,
  googleSignInEnabled = false,
  onClose,
  onAuthenticated,
  onModeChange,
}: AuthModalProps) {
  const bn = language === 'bn';

  const [regType, setRegType] = useState<RegistrationType>(initialRegType);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [dob, setDob] = useState('1998-01-01');
  const [gender, setGender] = useState<'Female' | 'Male'>(initialRegType === 'groom' ? 'Male' : 'Female');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [mfaEnabled, setMfaEnabled] = useState(true);

  // MFA challenge state
  const [challengeId, setChallengeId] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [deliveryNotice, setDeliveryNotice] = useState('');
  const [trustDevice, setTrustDevice] = useState(true);

  // Password reset
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleRegTypeChange = (type: RegistrationType) => {
    setRegType(type);
    if (type === 'bride') setGender('Female');
    if (type === 'groom') setGender('Male');
  };

  const handleGoogleNotice = () => {
    if (!googleSignInEnabled) {
      setInfoMsg(
        bn
          ? 'Google / Gmail সাইন-ইন সক্রিয় করতে সার্ভারে GOOGLE_OAUTH_CLIENT_ID সেট করা প্রয়োজন। এখন ফোন নম্বর বা ইমেইল ও পাসওয়ার্ড দিয়ে নিরাপদে লগইন/নিবন্ধন করুন।'
          : 'Google / Gmail sign-in requires configuring GOOGLE_OAUTH_CLIENT_ID on the server. Please sign in or register securely with your phone or email and password.'
      );
      return;
    }
    setInfoMsg(
      bn
        ? 'Google OAuth সংযোগ প্রস্তুত করা হয়েছে।'
        : 'Google OAuth sign-in is configured.'
    );
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password, deviceKey: getDeviceKey() }),
      });
      if (res.mfaRequired) {
        setChallengeId(res.challengeId);
        setDeliveryNotice(res.deliveryNotice || '');
        setInfoMsg(res.message);
      } else {
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/verify-mfa', {
        method: 'POST',
        body: JSON.stringify({ challengeId, code: otpCode.trim(), trustDevice }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!ageConfirmed) {
      setError(
        bn
          ? 'নিবন্ধনের জন্য অবশ্যই ১৮ বছর বা তার বেশি বয়সী হওয়ার নিশ্চয়তা দিন।'
          : 'Please confirm that the applicant is 18 years or older.'
      );
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
          registrationType: regType,
          gender,
          dob,
          deviceKey: getDeviceKey(),
        }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleOwnerSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/setup-owner', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
          mfaEnabled,
          deviceKey: getDeviceKey(),
        }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Owner setup failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/request-password-reset', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
      if (res.challengeId) {
        setChallengeId(res.challengeId);
        setDeliveryNotice(res.deliveryNotice || '');
        setResetStep('confirm');
      }
      setInfoMsg(res.message || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ challengeId, code: otpCode.trim(), newPassword: resetNewPass }),
      });
      setInfoMsg(bn ? 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে। এখন লগইন করুন।' : 'Password reset successful. Please sign in.');
      setChallengeId('');
      setOtpCode('');
      setResetStep('request');
      onModeChange('login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A0A14]/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg rounded-2xl bg-white frame-wedding p-6 sm:p-8 my-auto shadow-2xl animate-gentle-fade">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 p-2 rounded-full text-[#5C4B4F] hover:bg-[#9E1B32]/10 hover:text-[#9E1B32] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center mb-6">
          <BrandLogo size={54} />
          <h2 className="mt-3 text-2xl font-bold text-[#9E1B32]" style={{ fontFamily: 'var(--font-display)' }}>
            {mode === 'owner-setup' && (bn ? 'প্রথমবার মালিক সেটআপ' : 'First-Time Owner Setup')}
            {mode === 'login' && (challengeId ? (bn ? 'ডিভাইস যাচাই (OTP)' : 'Device Verification') : (bn ? 'অ্যাকাউন্টে লগইন' : 'Sign In'))}
            {mode === 'register' && (bn ? 'নতুন নিবন্ধন (১৮+)' : 'Create Account (18+)')}
            {mode === 'reset' && (bn ? 'পাসওয়ার্ড পুনরুদ্ধার' : 'Password Recovery')}
          </h2>
          <p className="text-sm text-[#5C4B4F] mt-1">
            {mode === 'owner-setup'
              ? bn
                ? 'আপনার মূল সুপার অ্যাডমিন অ্যাকাউন্ট তৈরি করুন। এটি শুধুমাত্র একবারই করা যায়।'
                : 'Create your original Owner Super Admin account. Locked automatically once claimed.'
              : bn
              ? 'সিলেটি ঘটক — নিরাপদ ও গোপনীয় ডিজিটাল ম্যাচমেকিং'
              : 'SYLHETI GHOTOK — Private & Trusted Digital Matchmaking'}
          </p>
        </div>

        {/* Mode Switcher */}
        {!challengeId && mode !== 'owner-setup' && (
          <div className="flex gap-1 p-1 bg-[#F8F2EE] border border-[#C4932E]/25 rounded-lg mb-5">
            <button
              type="button"
              onClick={() => {
                setError('');
                setInfoMsg('');
                onModeChange('login');
              }}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                mode === 'login' ? 'bg-[#9E1B32] text-white' : 'text-[#5C4B4F] hover:text-[#9E1B32]'
              }`}
            >
              <LogIn className="w-4 h-4" />
              {bn ? 'লগইন' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setError('');
                setInfoMsg('');
                onModeChange('register');
              }}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                mode === 'register' ? 'bg-[#9E1B32] text-white' : 'text-[#5C4B4F] hover:text-[#9E1B32]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              {bn ? 'নিবন্ধন' : 'Register'}
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg bg-[#9E1B32]/8 border border-[#9E1B32]/30 px-4 py-3 text-sm text-[#7C1427] font-medium">
            {error}
          </div>
        )}
        {infoMsg && (
          <div className="mb-4 rounded-lg bg-[#FBF6E9] border border-[#C4932E]/45 px-4 py-3 text-sm text-[#1F1517]">
            {infoMsg}
          </div>
        )}

        {/* Google / Gmail Sign-In Readiness */}
        {!challengeId && (mode === 'login' || mode === 'register') && (
          <div className="mb-4">
            <button
              type="button"
              onClick={handleGoogleNotice}
              className="w-full py-2.5 px-4 rounded-lg border border-[#C4932E]/45 bg-[#FDFBF8] hover:bg-[#F8F2EE] text-sm font-semibold text-[#1F1517] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z" />
              </svg>
              {bn ? 'Google / Gmail দিয়ে প্রবেশ করুন' : 'Continue with Google / Gmail'}
            </button>
            <div className="flex items-center gap-3 my-3.5 text-xs text-[#5C4B4F]">
              <div className="h-px flex-1 bg-[#C4932E]/25" />
              <span>{bn ? 'অথবা ফোন / ইমেইল' : 'or Phone / Email'}</span>
              <div className="h-px flex-1 bg-[#C4932E]/25" />
            </div>
          </div>
        )}

        {/* MFA Verification Step */}
        {mode === 'login' && challengeId && (
          <form onSubmit={handleVerifyMfa} className="space-y-4">
            {deliveryNotice && (
              <div className="rounded-lg bg-[#FBF6E9] border border-[#C4932E]/50 px-4 py-3 text-sm text-[#1F1517]">
                <p className="font-semibold">
                  {bn ? 'ফ্রি টিয়ার OTP ডেলিভারি নোটিশ:' : 'Free-Tier OTP Verification Notice:'}
                </p>
                <p className="mt-1 font-mono text-xl font-bold tracking-widest text-[#9E1B32] tabular-nums">
                  {deliveryNotice}
                </p>
                <p className="text-xs text-[#5C4B4F] mt-1">
                  {bn
                    ? 'এসএমএস/ইমেইল গেটওয়ে ছাড়া প্রিভিউ মোডে কোডটি এখানে দেখানো হচ্ছে।'
                    : 'Shown here in free-tier preview mode since no paid SMS/SMTP gateway is configured.'}
                </p>
              </div>
            )}
            <div>
              <label className="block text-sm font-semibold text-[#1F1517] mb-1.5">
                {bn ? '৬-অঙ্কের OTP কোড' : '6-Digit OTP Code'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                className="w-full px-4 py-3 rounded-lg border border-[#C4932E]/50 bg-white font-mono text-lg tracking-widest text-center focus:border-[#9E1B32]"
                placeholder="000000"
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm text-[#1F1517] cursor-pointer">
              <input
                type="checkbox"
                checked={trustDevice}
                onChange={(e) => setTrustDevice(e.target.checked)}
                className="w-4 h-4 accent-[#9E1B32]"
              />
              {bn ? 'এই ডিভাইসটিকে বিশ্বস্ত হিসেবে সংরক্ষণ করুন' : 'Trust this device for future sign-ins'}
            </label>
            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="w-full py-3 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? (bn ? 'যাচাই হচ্ছে...' : 'Verifying...') : (bn ? 'যাচাই ও লগইন করুন' : 'Verify & Sign In')}
            </button>
          </form>
        )}

        {/* Normal Login */}
        {mode === 'login' && !challengeId && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                {bn ? 'ইমেইল অথবা ফোন নম্বর' : 'Email or Phone Number'}
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={bn ? '017XXXXXXXX বা ইমেইল' : '017XXXXXXXX or email'}
                className="w-full px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[#1F1517] focus:border-[#9E1B32]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                {bn ? 'পাসওয়ার্ড' : 'Password'}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[#1F1517] focus:border-[#9E1B32]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? (bn ? 'প্রবেশ করছে...' : 'Signing in...') : (bn ? 'লগইন করুন' : 'Sign In')}
            </button>
            <div className="flex items-center justify-between text-sm pt-2">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfoMsg('');
                  setResetStep('request');
                  onModeChange('reset');
                }}
                className="text-[#9E1B32] hover:underline font-medium flex items-center gap-1 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {bn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
              </button>
              {!ownerExists && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    onModeChange('owner-setup');
                  }}
                  className="text-[#7C1427] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Crown className="w-3.5 h-3.5 text-[#C4932E]" />
                  {bn ? 'মালিক সেটআপ' : 'Owner Setup'}
                </button>
              )}
            </div>
          </form>
        )}

        {/* Adult 18+ Registration */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="grid grid-cols-3 gap-2">
              {(['bride', 'groom', 'guardian'] as RegistrationType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleRegTypeChange(t)}
                  className={`py-2.5 px-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                    regType === t
                      ? 'bg-[#9E1B32] text-white border-[#9E1B32]'
                      : 'bg-white text-[#1F1517] border-[#C4932E]/40 hover:border-[#9E1B32]'
                  }`}
                >
                  {t === 'bride' ? (bn ? 'পাত্রী' : 'Bride') : t === 'groom' ? (bn ? 'পাত্র' : 'Groom') : (bn ? 'অভিভাবক' : 'Guardian')}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                {bn ? 'পূর্ণ নাম' : 'Full Name'} *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                  {bn ? 'মোবাইল নম্বর' : 'Phone Number'} *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                  {bn ? 'জন্মতারিখ (১৮+)' : 'Date of Birth (18+)'} *
                </label>
                <input
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                  {bn ? 'লিঙ্গ' : 'Gender'} *
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'Female' | 'Male')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
                >
                  <option value="Female">{bn ? 'মহিলা (পাত্রী)' : 'Female'}</option>
                  <option value="Male">{bn ? 'পুরুষ (পাত্র)' : 'Male'}</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                  {bn ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                {bn ? 'পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)' : 'Password (min 8 chars)'} *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
              />
            </div>
            <label className="flex items-start gap-2.5 text-sm text-[#1F1517] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="w-4 h-4 mt-1 accent-[#9E1B32] shrink-0"
              />
              <span>
                {bn
                  ? 'আমি নিশ্চিত করছি যে পাত্র/পাত্রীর বয়স ১৮ বছর বা তার বেশি এবং প্রদত্ত তথ্য সত্য।'
                  : 'I confirm that the marriage applicant is aged 18 or older and the provided details are truthful.'}
              </span>
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? (bn ? 'নিবন্ধন হচ্ছে...' : 'Creating account...') : (bn ? 'নিবন্ধন সম্পন্ন করুন' : 'Complete Registration')}
            </button>
          </form>
        )}

        {/* First-time Owner Super Admin Setup */}
        {mode === 'owner-setup' && (
          <form onSubmit={handleOwnerSetup} className="space-y-3.5">
            <div className="rounded-lg bg-[#F9EFF1] border border-[#C4932E]/45 px-4 py-3 text-sm text-[#7C1427] flex gap-2.5">
              <ShieldCheck className="w-5 h-5 shrink-0 text-[#C4932E] mt-0.5" />
              <span>
                {bn
                  ? 'কোনো হার্ডকোড করা পাসওয়ার্ড নেই। আপনার নিজের শক্তিশালী পাসওয়ার্ড দিয়ে মূল মালিক অ্যাকাউন্ট তৈরি করুন — এরপর অন্য মোবাইল বা কম্পিউটার থেকে OTP সহ নিরাপদে লগইন করতে পারবেন।'
                  : 'No hardcoded passwords exist. Set your own strong Owner Super Admin password here — afterward you can securely sign in across devices with OTP verification.'}
              </span>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                {bn ? 'মালিকের পূর্ণ নাম' : 'Owner Full Name'} *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={bn ? 'যেমন: মূল ঘটক / মালিক' : 'e.g. Owner Ghotok'}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                  {bn ? 'ইমেইল' : 'Email'} *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                  {bn ? 'মোবাইল নম্বর' : 'Phone'} *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01778897976"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                {bn ? 'শক্তিশালী পাসওয়ার্ড (কমপক্ষে ১০ অক্ষর)' : 'Strong Password (min 10 chars)'} *
              </label>
              <input
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-[#1F1517] cursor-pointer">
              <input
                type="checkbox"
                checked={mfaEnabled}
                onChange={(e) => setMfaEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#9E1B32]"
              />
              {bn ? 'নতুন ডিভাইস লগইনে OTP (মাল্টি-ফ্যাক্টর) চালু রাখুন' : 'Enable OTP verification for new devices'}
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white font-semibold transition-colors cursor-pointer"
            >
              {loading ? (bn ? 'তৈরি হচ্ছে...' : 'Creating Owner Account...') : (bn ? 'মূল মালিক অ্যাকাউন্ট তৈরি করুন' : 'Claim Owner Super Admin')}
            </button>
          </form>
        )}

        {/* Password Reset */}
        {mode === 'reset' && (
          resetStep === 'request' ? (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#1F1517] mb-1">
                  {bn ? 'নিবন্ধিত ইমেইল অথবা ফোন নম্বর' : 'Registered Email or Phone'}
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white font-semibold cursor-pointer"
              >
                {loading ? '...' : (bn ? 'রিসেট OTP পাঠান' : 'Send Reset OTP')}
              </button>
            </form>
          ) : (
            <form onSubmit={handleConfirmReset} className="space-y-4">
              {deliveryNotice && (
                <div className="rounded-lg bg-[#FBF6E9] border border-[#C4932E]/45 px-4 py-2.5 text-sm">
                  <span>{bn ? 'রিসেট OTP কোড: ' : 'Reset OTP Code: '}</span>
                  <strong className="font-mono tracking-widest text-[#9E1B32]">{deliveryNotice}</strong>
                </div>
              )}
              <input
                type="text"
                required
                maxLength={6}
                placeholder={bn ? '৬-অঙ্কের কোড' : '6-digit code'}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                className="w-full px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white font-mono text-center tracking-widest"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder={bn ? 'নতুন পাসওয়ার্ড' : 'New password'}
                value={resetNewPass}
                onChange={(e) => setResetNewPass(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white font-semibold cursor-pointer"
              >
                {loading ? '...' : (bn ? 'নতুন পাসওয়ার্ড সেট করুন' : 'Update Password')}
              </button>
            </form>
          )
        )}
      </div>
    </div>
  );
}
