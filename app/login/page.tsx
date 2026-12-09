'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Lock, Mail, Eye, EyeOff, ArrowRight, KeyRound, ArrowLeft,
  Sparkles, ShieldCheck, ScanText, CalendarCheck2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CrelosiaIcon, CrelosiaWordmark } from '../components/crelosia-logo';
import { login, logout, getToken, getUser, refreshUser, requestPasswordReset, confirmPasswordReset } from '../lib/auth';
import { Checkbox, Field, Input } from '../components/ui';
import { useSettings } from '../lib/settings';
import { APPLE_SPRINGS, useAppleReducedMotion } from '../lib/apple-motion';

type Mode = 'login' | 'reset-request' | 'reset-confirm';

const REMEMBER_KEY = 'petcare-pro-remember';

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

  const highlights = [
    {
      icon: ScanText,
      title: 'Instant OCR Diagnostics',
      desc: 'Extract lab values into standardized clinic PDFs in seconds.',
    },
    {
      icon: CalendarCheck2,
      title: 'Appointments & Patient Portal',
      desc: 'Live queue tokens, WhatsApp reminders, and self-registration.',
    },
    {
      icon: ShieldCheck,
      title: 'Multi-Clinic Data Isolation',
      desc: 'Dedicated clinic branding, staff roles, and branch controls.',
    },
  ];

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-canvas">
      {/* Left Modern Apple Editorial Showcase */}
      <aside className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-gradient-to-br from-grape via-plum to-iris text-white p-12 xl:p-16 flex-col justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 w-96 h-96 rounded-full bg-white/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 w-[420px] h-[420px] rounded-full bg-iris/35 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-lg">
            <CrelosiaIcon className="w-9 h-9" />
          </div>
          <div>
            <div className="text-xl font-bold tracking-[-0.02em]">Crelosia</div>
            <div className="text-[10.5px] uppercase tracking-[0.18em] text-white/70 font-semibold">
              Clinic Cloud Platform
            </div>
          </div>
        </div>

        <div className="relative max-w-lg my-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/14 backdrop-blur-md border border-white/20 text-[11px] font-semibold tracking-wide mb-5">
            <Sparkles className="w-3.5 h-3.5" />
            Veterinary &amp; Medical Practice Suite
          </div>
          <h1 className="apple-title text-[36px] xl:text-[42px] font-bold leading-[1.1] tracking-[-0.03em]">
            Clinical workflows, crafted with clarity.
          </h1>
          <p className="text-[15px] text-white/80 mt-4 leading-relaxed">
            Manage patient records, digital prescriptions, diagnostic lab reports, billing, and WhatsApp communication from one calm workspace.
          </p>

          <div className="mt-8 space-y-3">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 p-4 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15"
                >
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Icon className="w-4.5 h-4.5 text-white" />
                  </div>
                  <div>
                    <div className="text-[13.5px] font-semibold">{item.title}</div>
                    <div className="text-xs text-white/75 mt-0.5 leading-relaxed">{item.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative text-xs text-white/65 flex items-center justify-between">
          <span>Encrypted Role-Based Access</span>
          <span>Crelosia Cloud</span>
        </div>
      </aside>

      {/* Right Frosted Sign-In Workspace */}
      <main className="lg:col-span-6 flex items-center justify-center px-5 py-10 sm:px-8 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-1/4 w-[460px] h-[340px] rounded-full bg-plum/[0.06] blur-3xl"
        />

        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.ui}
          className="relative w-full max-w-[430px] bg-surface/95 backdrop-blur-2xl rounded-[28px] border border-ink/[0.08] dark:border-white/[0.12] shadow-apple-sheet p-7 sm:p-9"
        >
          <div className="flex justify-center mb-7 lg:mb-6">
            {settings.clinicLogo ? (
              <img src={settings.clinicLogo} alt={settings.clinicName} className="max-w-[144px] max-h-14 rounded-2xl object-contain" />
            ) : (
              <CrelosiaWordmark />
            )}
          </div>

          <AnimatePresence mode="wait">
            {mode === 'login' && (
              <motion.div
                key="mode-login"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.snappy}
              >
                <div className="text-center lg:text-left">
                  <h2 className="apple-title text-[24px] font-bold text-ink">Sign in to workspace</h2>
                  <p className="text-[13px] text-ink/55 mt-1">Enter your clinic or patient portal credentials.</p>
                </div>

                {resetMsg && (
                  <div className="mt-4 text-xs text-plum bg-lilac border border-plum/20 rounded-xl px-3.5 py-2.5">
                    {resetMsg}
                  </div>
                )}

                <form onSubmit={submit} className="mt-6 space-y-4">
                  <Field label="Email address">
                    <Input
                      type="email"
                      icon={Mail}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="doctor@clinic.com"
                    />
                  </Field>
                  <Field label="Password">
                    <div className="relative">
                      <Input
                        type={showPass ? 'text' : 'password'}
                        icon={Lock}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="[&_input]:pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        aria-label={showPass ? 'Hide password' : 'Show password'}
                        className="hv-icon absolute right-3 top-1/2 -translate-y-1/2 z-10 text-ink/40 hover:text-plum"
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </Field>

                  {error && (
                    <div className="text-xs text-coral bg-coral/10 border border-coral/20 rounded-xl px-3.5 py-2.5">
                      {error}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-0.5">
                    <Checkbox
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      label="Keep me signed in"
                    />

                    <button
                      type="button"
                      onClick={() => { setMode('reset-request'); setError(''); setResetEmail(email); }}
                      className="text-xs text-plum hover:underline font-semibold"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="hv-lift w-full h-11 rounded-[13px] bg-gradient-to-r from-plum to-grape text-white text-sm font-semibold shadow-lift-sm hover:shadow-lift flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {loading ? 'Signing in...' : <>Continue <ArrowRight className="w-4 h-4 hv-slide" /></>}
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
                  onClick={() => { setMode('login'); setError(''); }}
                  className="hv-slide-parent inline-flex items-center gap-1.5 text-xs font-medium text-ink/60 hover:text-plum transition-colors mb-4"
                >
                  <ArrowLeft className="w-3.5 h-3.5 hv-slide-back" /> Back to sign in
                </button>
                <h2 className="apple-title text-[22px] font-bold text-ink">Reset your password</h2>
                <p className="text-[13px] text-ink/55 mt-1">We&apos;ll send password recovery instructions to your email.</p>
                <form onSubmit={submitResetRequest} className="mt-6 space-y-4">
                  <Field label="Email address">
                    <Input
                      type="email"
                      icon={Mail}
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="doctor@clinic.com"
                    />
                  </Field>
                  {error && (
                    <div className="text-xs text-coral bg-coral/10 border border-coral/20 rounded-xl px-3.5 py-2.5">
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="hv-lift w-full h-11 rounded-[13px] bg-gradient-to-r from-plum to-grape text-white text-sm font-semibold shadow-lift-sm hover:shadow-lift flex items-center justify-center gap-2 disabled:opacity-60"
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
                  onClick={() => { setMode('login'); setError(''); }}
                  className="hv-slide-parent inline-flex items-center gap-1.5 text-xs font-medium text-ink/60 hover:text-plum transition-colors mb-4"
                >
                  <ArrowLeft className="w-3.5 h-3.5 hv-slide-back" /> Back to sign in
                </button>
                <h2 className="apple-title text-[22px] font-bold text-ink">Choose new password</h2>
                <p className="text-[13px] text-ink/55 mt-1">{resetMsg}</p>
                <form onSubmit={submitResetConfirm} className="mt-6 space-y-4">
                  <Field label="New password" hint="Minimum 6 characters">
                    <Input
                      type="password"
                      icon={Lock}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 6 characters"
                    />
                  </Field>
                  {error && (
                    <div className="text-xs text-coral bg-coral/10 border border-coral/20 rounded-xl px-3.5 py-2.5">
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="hv-lift w-full h-11 rounded-[13px] bg-gradient-to-r from-plum to-grape text-white text-sm font-semibold shadow-lift-sm hover:shadow-lift flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {loading ? 'Resetting...' : <><KeyRound className="w-4 h-4" /> Update password</>}
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </main>
    </div>
  );
}
