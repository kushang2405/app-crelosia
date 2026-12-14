'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import { Lock, Mail, KeyRound, ArrowLeft } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CrelosiaIcon, CrelosiaWordmark } from '../components/crelosia-logo';
import { login, logout, getToken, getUser, refreshUser, requestPasswordReset, confirmPasswordReset } from '../lib/auth';
import { Checkbox } from '../components/ui';
import { useSettings } from '../lib/settings';
import { APPLE_SPRINGS, useAppleReducedMotion } from '../lib/apple-motion';

type Mode = 'login' | 'reset-request' | 'reset-confirm';

const REMEMBER_KEY = 'petcare-pro-remember';

/** Stacked-label pill input scaled comfortably for full-screen sign-in. */
function StackedInput({
  icon: Icon,
  label,
  rightSlot,
  ...inputProps
}: {
  icon: LucideIcon;
  label: string;
  rightSlot?: React.ReactNode;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="group flex items-center gap-4 px-4 py-3.5 rounded-2xl bg-ink/[0.045] dark:bg-white/[0.06] border border-transparent focus-within:bg-surface focus-within:border-plum/40 focus-within:ring-2 focus-within:ring-plum/15 transition-all">
      <Icon className="w-5 h-5 text-ink/40 group-focus-within:text-plum shrink-0 transition-colors" />
      <label className="flex-1 min-w-0 cursor-text">
        <div className="text-[11.5px] font-medium text-ink/50 leading-none mb-1.5">{label}</div>
        <input
          {...inputProps}
          className="w-full bg-transparent text-[15px] font-semibold text-ink placeholder:font-normal placeholder:text-ink/30 focus:outline-none"
        />
      </label>
      {rightSlot}
    </div>
  );
}

/** SVG #1 (Bottom-Left): Pure white-line clinical EMR & ECG vitals wireframe. */
function HeroEmrLineSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 190"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      {/* Diagonal subtle lines accent */}
      <g stroke="rgba(255,255,255,0.22)" strokeWidth="1.4" strokeLinecap="round">
        <line x1="16" y1="26" x2="34" y2="8" />
        <line x1="16" y1="40" x2="48" y2="8" />
        <line x1="22" y1="48" x2="54" y2="16" />
      </g>

      {/* Main transparent EMR tablet / clinical monitor outline */}
      <rect
        x="24"
        y="34"
        width="186"
        height="136"
        rx="18"
        stroke="rgba(255,255,255,0.9)"
        strokeWidth="2.2"
      />
      <line x1="24" y1="64" x2="210" y2="64" stroke="rgba(255,255,255,0.4)" strokeWidth="1.6" />
      <rect x="40" y="45" width="48" height="9" rx="4.5" stroke="rgba(255,255,255,0.8)" strokeWidth="1.6" />
      <circle cx="178" cy="49.5" r="2.8" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
      <circle cx="190" cy="49.5" r="2.8" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />

      {/* Live ECG heartbeat waveform */}
      <path
        d="M 42 98 H 66 L 75 78 L 86 116 L 96 86 L 104 98 H 192"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Patient file checklist lines */}
      <circle cx="48" cy="134" r="6" stroke="rgba(255,255,255,0.85)" strokeWidth="1.8" />
      <path d="M 45.5 134 L 47.5 136 L 51.5 132" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="62" y1="134" x2="152" y2="134" stroke="rgba(255,255,255,0.72)" strokeWidth="2" strokeLinecap="round" />

      <circle cx="48" cy="152" r="6" stroke="rgba(255,255,255,0.55)" strokeWidth="1.8" />
      <line x1="62" y1="152" x2="128" y2="152" stroke="rgba(255,255,255,0.48)" strokeWidth="2" strokeLinecap="round" />

      {/* Medical plus accent */}
      <path d="M 222 88 V 100 M 216 94 H 228" stroke="rgba(255,255,255,0.65)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** SVG #2 (Lower Curve): Pure white-line Rx & diagnostic shield vector. */
function HeroRxLineSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 210 210"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      {/* Dotted matrix accent */}
      <g fill="rgba(255,255,255,0.34)">
        <circle cx="148" cy="164" r="1.8" />
        <circle cx="162" cy="164" r="1.8" />
        <circle cx="176" cy="164" r="1.8" />
        <circle cx="148" cy="178" r="1.8" />
        <circle cx="162" cy="178" r="1.8" />
        <circle cx="176" cy="178" r="1.8" />
      </g>

      {/* Wireframe medical prescription bottle */}
      <rect x="46" y="42" width="44" height="14" rx="5" stroke="#FFFFFF" strokeWidth="2.2" />
      <rect x="34" y="56" width="68" height="88" rx="16" stroke="#FFFFFF" strokeWidth="2.3" />
      <path d="M 68 84 V 114 M 53 99 H 83" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />

      {/* Dashed sync line to verified circle */}
      <path
        d="M 102 98 H 126"
        stroke="rgba(255,255,255,0.5)"
        strokeWidth="1.8"
        strokeDasharray="4 4"
        strokeLinecap="round"
      />

      {/* Verified diagnostic check circle */}
      <circle cx="154" cy="98" r="26" stroke="rgba(255,255,255,0.9)" strokeWidth="2.2" />
      <path
        d="M 143 98 L 151 106 L 166 90"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Small floating capsule outline */}
      <g transform="rotate(-24 128 46)">
        <rect x="110" y="38" width="36" height="16" rx="8" stroke="rgba(255,255,255,0.7)" strokeWidth="1.8" />
        <line x1="128" y1="38" x2="128" y2="54" stroke="rgba(255,255,255,0.7)" strokeWidth="1.6" />
      </g>

      <circle cx="44" cy="168" r="5" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" />
    </svg>
  );
}

/** Form-side Brand-Color Line-Art SVG (uses --c-plum / --c-iris lines, zero fill). */
function FormBrandCornerSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 150"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      {/* Dot grid in soft brand tint */}
      <g fill="rgb(var(--c-plum) / 0.2)">
        <circle cx="24" cy="116" r="1.8" />
        <circle cx="38" cy="116" r="1.8" />
        <circle cx="52" cy="116" r="1.8" />
        <circle cx="24" cy="130" r="1.8" />
        <circle cx="38" cy="130" r="1.8" />
        <circle cx="52" cy="130" r="1.8" />
      </g>

      {/* Wireframe clinical report / lab document in brand lines */}
      <rect
        x="72"
        y="34"
        width="82"
        height="98"
        rx="14"
        stroke="rgb(var(--c-plum) / 0.28)"
        strokeWidth="2"
      />
      <line x1="88" y1="54" x2="124" y2="54" stroke="rgb(var(--c-iris) / 0.45)" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="88" y1="68" x2="138" y2="68" stroke="rgb(var(--c-plum) / 0.22)" strokeWidth="1.8" strokeLinecap="round" />

      {/* Mini pulse line inside report */}
      <path
        d="M 88 92 H 98 L 103 82 L 109 102 L 114 88 L 119 92 H 138"
        stroke="rgb(var(--c-iris) / 0.48)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="88" y1="114" x2="130" y2="114" stroke="rgb(var(--c-plum) / 0.22)" strokeWidth="1.8" strokeLinecap="round" />

      {/* Overlapping circular check badge in brand color line */}
      <circle
        cx="68"
        cy="42"
        r="16"
        stroke="rgb(var(--c-iris) / 0.42)"
        strokeWidth="2"
      />
      <path
        d="M 61.5 42 L 66 46.5 L 75 37.5"
        stroke="rgb(var(--c-plum) / 0.42)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Medical cross mark */}
      <path d="M 152 16 V 26 M 147 21 H 157" stroke="rgb(var(--c-plum) / 0.3)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Subtle top-right brand hairline SVG accent on form panel. */
function FormBrandTopSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 90"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <circle cx="84" cy="36" r="22" stroke="rgb(var(--c-plum) / 0.16)" strokeWidth="1.8" />
      <path
        d="M 68 36 H 76 L 80 28 L 85 44 L 89 34 L 93 36 H 100"
        stroke="rgb(var(--c-iris) / 0.38)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M 42 22 V 30 M 38 26 H 46" stroke="rgb(var(--c-plum) / 0.25)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="52" cy="56" r="3.5" stroke="rgb(var(--c-iris) / 0.3)" strokeWidth="1.5" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { settings } = useSettings();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<Mode>('login');
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMsg, setResetMsg] = useState('');
  const reduced = useAppleReducedMotion();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.remember) {
          setEmail(parsed.email || '');
          setPassword(parsed.password || '');
          setRememberMe(true);
        }
      }
    } catch {
      // ignore
    }

    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const em = params.get('email');
    if (token) {
      setResetToken(token);
      if (em) setResetEmail(em);
      setMode('reset-confirm');
      return;
    }
    if (getToken() && getUser()) {
      refreshUser().then((fresh) => {
        if (fresh) {
          if (fresh.isRootSuperAdmin || fresh.email?.toLowerCase() === 'superadmin@gmail.com') {
            router.replace('/superadmin');
          } else if (fresh.accountType === 'patient' || fresh.role === 'Pet Owner') {
            router.replace('/portal');
          } else {
            router.replace(fresh.role === 'Staff' ? '/attendance' : '/');
          }
        }
      });
    } else {
      logout();
    }
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const u = await login(email, password);
      if (rememberMe) {
        localStorage.setItem(REMEMBER_KEY, JSON.stringify({ email, password, remember: true }));
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }
      if (u.isRootSuperAdmin || email.trim().toLowerCase() === 'superadmin@gmail.com') {
        router.push('/superadmin');
      } else if (u.accountType === 'patient' || u.role === 'Pet Owner') {
        router.push('/portal');
      } else {
        router.push(u.role === 'Staff' ? '/attendance' : '/');
      }
    } catch (err) {
      setError((err as Error).message || 'Invalid email or password. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const submitResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await requestPasswordReset(resetEmail);
      setResetMsg('If that email exists, reset instructions will be sent through the configured email service.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const submitResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await confirmPasswordReset(resetToken, newPassword);
      setMode('login');
      setEmail(resetEmail);
      setResetMsg('Password reset successfully. You can now sign in.');
      setNewPassword('');
      setResetToken('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full relative overflow-hidden flex items-center justify-center p-3 sm:p-5 lg:p-7"
      style={{
        background:
          'radial-gradient(110% 110% at 15% 15%, rgb(var(--c-iris)) 0%, rgb(var(--c-plum)) 52%, rgb(var(--c-grape)) 100%)',
      }}
    >
      {/* Subtle outer ambient backdrop glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full bg-white/[0.06] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 -right-24 w-[520px] h-[520px] rounded-full bg-white/[0.05] blur-3xl"
      />

      {/* Full-proportion Centered Split Login Card */}
      <motion.div
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.ui}
        className="relative w-full max-w-[1380px] min-h-[calc(100vh-1.5rem)] sm:min-h-[calc(100vh-2.5rem)] lg:min-h-[min(820px,calc(100vh-3.5rem))] bg-surface rounded-[26px] sm:rounded-[32px] shadow-[0_36px_96px_-18px_rgba(12,6,34,0.58),0_0_0_1px_rgba(255,255,255,0.12)] overflow-hidden grid grid-cols-1 lg:grid-cols-12"
      >
        {/* Left Branded Panel with Curved Divider & Two Positioned White-Line SVGs */}
        <aside
          className="hidden lg:flex lg:col-span-6 relative overflow-hidden flex-col justify-between p-11 xl:p-14 text-white"
          style={{
            background:
              'radial-gradient(125% 110% at 22% 16%, rgb(var(--c-iris)) 0%, rgb(var(--c-plum)) 54%, rgb(var(--c-grape)) 100%)',
          }}
        >
          {/* Soft interior glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-20 w-80 h-80 rounded-full bg-white/[0.08] blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-12 w-72 h-72 rounded-full bg-white/[0.06] blur-3xl"
          />

          {/* Top-left larger brand logo */}
          <div className="relative z-20 flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shadow-md">
              <CrelosiaIcon className="w-11 h-11" />
            </div>
            <div>
              <span className="text-[28px] xl:text-[30px] font-extrabold tracking-[-0.025em] text-white block leading-none">
                Crelosia
              </span>
              <span className="text-[11px] uppercase tracking-[0.22em] text-white/75 font-semibold mt-1 block">
                Clinic Cloud
              </span>
            </div>
          </div>

          {/* Upper-middle bold welcome copy scaled proportionally */}
          <div className="relative z-20 max-w-[460px] my-auto pb-40 xl:pb-44 pr-12">
            <h1 className="text-[48px] xl:text-[56px] font-extrabold uppercase tracking-[-0.03em] leading-[1.03] text-white">
              Welcome Back
            </h1>
            <p className="text-[14.5px] xl:text-[16px] font-bold uppercase tracking-[0.07em] text-white/[0.94] mt-3.5">
              Your clinic&apos;s care, in one place
            </p>
            <p className="text-[15px] xl:text-[16px] leading-relaxed text-white/[0.8] mt-3.5 max-w-[420px]">
              Patients, visits, prescriptions and lab reports stay right where you left them. Sign in and continue care.
            </p>
          </div>

          {/* Positioned White-Line SVG #1: Bottom-Left corner */}
          <HeroEmrLineSvg className="absolute bottom-3 left-5 xl:bottom-5 xl:left-7 w-[225px] xl:w-[255px] h-auto z-20" />

          {/* Positioned White-Line SVG #2: Lower-Right near curved seam */}
          <HeroRxLineSvg className="absolute bottom-5 right-16 xl:bottom-7 xl:right-20 w-[185px] xl:w-[215px] h-auto z-20" />

          {/* Curved organic wave separator bridging purple left to surface right */}
          <svg
            viewBox="0 0 120 600"
            preserveAspectRatio="none"
            className="pointer-events-none absolute right-0 top-0 bottom-0 h-full w-[130px] xl:w-[150px] z-10"
            aria-hidden="true"
          >
            <path
              d="M 42 0 C 102 150, 108 415, 14 600 L 120 600 L 120 0 Z"
              fill="rgb(var(--c-surface))"
            />
          </svg>
        </aside>

        {/* Right Sign-In Form Panel with Brand-Color Line-Art SVGs */}
        <main className="lg:col-span-6 relative bg-surface flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 xl:px-20 z-20">
          {/* Top-right subtle brand-color line SVG */}
          <FormBrandTopSvg className="hidden sm:block absolute top-5 left-6 xl:top-7 xl:left-8 w-[125px] xl:w-[140px] h-auto z-10" />

          {/* Bottom-right brand-color clinical line SVG */}
          <FormBrandCornerSvg className="hidden sm:block absolute bottom-4 right-5 xl:bottom-6 xl:right-8 w-[170px] xl:w-[195px] h-auto z-10" />

          <div className="relative z-20 w-full max-w-[500px] xl:max-w-[520px] mx-auto">
            {/* Larger Brand mark visible on mobile */}
            <div className="mb-8 flex justify-center lg:hidden">
              {settings.clinicLogo ? (
                <img
                  src={settings.clinicLogo}
                  alt={settings.clinicName}
                  className="max-w-[180px] max-h-16 rounded-xl object-contain"
                />
              ) : (
                <CrelosiaWordmark className="scale-110" />
              )}
            </div>

            {settings.clinicLogo && (
              <div className="hidden lg:flex items-center gap-3 mb-7">
                <img
                  src={settings.clinicLogo}
                  alt={settings.clinicName}
                  className="h-14 max-w-[180px] rounded-xl object-contain"
                />
              </div>
            )}

            <AnimatePresence mode="wait">
              {mode === 'login' && (
                <motion.div
                  key="mode-login"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.snappy}
                >
                  <div>
                    <h2 className="apple-title text-[36px] xl:text-[40px] font-bold text-ink tracking-[-0.025em]">
                      Sign in
                    </h2>
                    <p className="text-[15px] text-ink/55 mt-1.5">
                      Use your clinic email to get back to your workspace.
                    </p>
                  </div>

                  {resetMsg && (
                    <div className="mt-5 text-xs text-plum bg-lilac border border-plum/20 rounded-xl px-4 py-3">
                      {resetMsg}
                    </div>
                  )}

                  <form onSubmit={submit} className="mt-8 space-y-4">
                    <StackedInput
                      icon={Mail}
                      label="Clinic email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="doctor@crelosia.com"
                    />

                    <StackedInput
                      icon={Lock}
                      label="Password"
                      type={showPass ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      rightSlot={
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          aria-label={showPass ? 'Hide password' : 'Show password'}
                          className="text-[11.5px] font-bold tracking-wider uppercase text-ink/55 hover:text-plum transition-colors px-2 py-1 shrink-0"
                        >
                          {showPass ? 'Hide' : 'Show'}
                        </button>
                      }
                    />

                    {error && (
                      <div className="text-xs text-coral bg-coral/10 border border-coral/20 rounded-xl px-4 py-3">
                        {error}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1.5 pb-2">
                      <Checkbox
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        label="Remember me"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset-request');
                          setError('');
                          setResetMsg('');
                          setResetEmail(email);
                        }}
                        className="text-[13.5px] text-plum hover:underline font-semibold"
                      >
                        Forgot password?
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="hv-lift w-full h-[52px] rounded-2xl bg-gradient-to-r from-plum to-grape text-white text-[15.5px] font-semibold shadow-lift-sm hover:shadow-lift flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {loading ? 'Signing in...' : 'Sign in'}
                    </button>
                  </form>
                </motion.div>
              )}

              {mode === 'reset-request' && (
                <motion.div
                  key="mode-reset-request"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.snappy}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className="hv-slide-parent inline-flex items-center gap-1.5 text-xs font-medium text-ink/60 hover:text-plum transition-colors mb-5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 hv-slide-back" /> Back to sign in
                  </button>
                  <h2 className="apple-title text-[32px] font-bold text-ink">
                    Reset your password
                  </h2>
                  <p className="text-[15px] text-ink/55 mt-1.5">
                    We&apos;ll send password recovery instructions to your email.
                  </p>
                  <form onSubmit={submitResetRequest} className="mt-7 space-y-4">
                    <StackedInput
                      icon={Mail}
                      label="Clinic email"
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="doctor@crelosia.com"
                    />
                    {resetMsg && (
                      <div className="text-xs text-plum bg-lilac border border-plum/20 rounded-xl px-4 py-3">
                        {resetMsg}
                      </div>
                    )}
                    {error && (
                      <div className="text-xs text-coral bg-coral/10 border border-coral/20 rounded-xl px-4 py-3">
                        {error}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={loading}
                      className="hv-lift w-full h-[52px] rounded-2xl bg-gradient-to-r from-plum to-grape text-white text-[15.5px] font-semibold shadow-lift-sm hover:shadow-lift flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {loading ? 'Sending...' : <><KeyRound className="w-4 h-4" /> Send reset link</>}
                    </button>
                  </form>
                </motion.div>
              )}

              {mode === 'reset-confirm' && (
                <motion.div
                  key="mode-reset-confirm"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.snappy}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                    className="hv-slide-parent inline-flex items-center gap-1.5 text-xs font-medium text-ink/60 hover:text-plum transition-colors mb-5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 hv-slide-back" /> Back to sign in
                  </button>
                  <h2 className="apple-title text-[32px] font-bold text-ink">
                    Choose new password
                  </h2>
                  <p className="text-[15px] text-ink/55 mt-1.5">
                    {resetMsg || 'Enter a new password (minimum 6 characters).'}
                  </p>
                  <form onSubmit={submitResetConfirm} className="mt-7 space-y-4">
                    <StackedInput
                      icon={Lock}
                      label="New password (min 6 chars)"
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                    {error && (
                      <div className="text-xs text-coral bg-coral/10 border border-coral/20 rounded-xl px-4 py-3">
                        {error}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={loading}
                      className="hv-lift w-full h-[52px] rounded-2xl bg-gradient-to-r from-plum to-grape text-white text-[15.5px] font-semibold shadow-lift-sm hover:shadow-lift flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {loading ? 'Resetting...' : <><KeyRound className="w-4 h-4" /> Update password</>}
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>
      </motion.div>
    </div>
  );
}
