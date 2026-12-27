'use client';

import { ReactNode, useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { Modal, Field, Input, Button } from './ui';
import { useRequireAuth, changePassword } from '../lib/auth';
import { canAccessModule, type Module } from '../lib/platform';
import { useFeatures } from '../lib/features';
import { useHospital, isPageAllowed } from '../lib/hospital';
import { APPLE_SPRINGS, useAppleReducedMotion } from '../lib/apple-motion';

export default function Shell({
  title,
  subtitle,
  module,
  children,
}: {
  title: string;
  subtitle?: string;
  module?: Module;
  children: ReactNode;
}) {
  const user = useRequireAuth();
  const [pwOpen, setPwOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const pathname = usePathname();
  const { features } = useFeatures();
  const { hospital } = useHospital();
  const reduced = useAppleReducedMotion();

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <div className="text-sm text-ink/50">Redirecting to sign in...</div>
      </div>
    );
  }

  const pageBlocked = Boolean(module && !isPageAllowed(hospital, module));
  const isFeatureDisabled =
    pageBlocked ||
    (module === 'reports' && !features.reports) ||
    (module === 'certificates' && !features.certificates) ||
    (module === 'radiology' && !features.xrayImaging);

  const permitted = !module || (canAccessModule(user.role, module, user.pagePermissions) && !isFeatureDisabled);

  const handleChangePassword = async () => {
    setPwError('');
    setPwSuccess(false);
    if (newPw.length < 6) {
      setPwError('New password must be at least 6 characters');
      return;
    }
    try {
      await changePassword(currentPw, newPw);
      setPwSuccess(true);
      setCurrentPw('');
      setNewPw('');
      setTimeout(() => { setPwOpen(false); setPwSuccess(false); }, 2000);
    } catch (err) {
      setPwError((err as Error).message);
    }
  };

  return (
    <div className="min-h-screen flex bg-canvas relative">
      {/* Subtle Apple ambient canvas tint */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgb(var(--c-plum)/0.045),transparent_55%)]"
      />
      <Sidebar
        role={user.role}
        branch={user.branch}
        pagePermissions={user.pagePermissions}
        mobileOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
      />
      <div className="relative flex-1 min-w-0 flex flex-col">
        <Topbar
          title={title}
          subtitle={subtitle}
          user={user}
          onPasswordChange={() => setPwOpen(true)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />
        <main className="flex-1 px-4 pt-5 pb-8 sm:px-6 md:px-7 lg:pt-6 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {permitted ? (
            <motion.div
              key={pathname}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.snappy}
            >
              {/* iOS / macOS Large Display Header */}
              <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
                <div>
                  <h1 className="apple-title text-[24px] sm:text-[28px] font-bold text-ink">{title}</h1>
                  {subtitle && (
                    <p className="text-[13px] text-ink/50 mt-0.5">{subtitle}</p>
                  )}
                </div>
              </div>
              {children}
            </motion.div>
          ) : isFeatureDisabled ? (
            <div className="flex flex-col items-center justify-center text-center py-20">
              <div className="w-14 h-14 rounded-2xl bg-coral/15 text-coral flex items-center justify-center mb-4">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-semibold text-ink">Section Unavailable</h2>
              <p className="text-sm text-ink/55 mt-1.5 max-w-sm leading-relaxed">
                The requested section is currently unavailable.
              </p>
              <Link
                href="/"
                className="hv-lift mt-6 inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-plum text-white text-sm font-medium"
              >
                Back to dashboard
              </Link>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center py-20">
              <div className="w-14 h-14 rounded-2xl bg-coral/15 text-coral flex items-center justify-center mb-4">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-semibold text-ink">You do not have access to this section</h2>
              <p className="text-sm text-ink/55 mt-1.5 max-w-sm leading-relaxed">
                Your role ({user.role}) does not include the <span className="font-medium text-ink/75">{module}</span> module.
                If you need it, ask a Super Admin to update your permissions.
              </p>
              <Link
                href="/"
                className="hv-lift mt-6 inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-plum text-white text-sm font-medium"
              >
                Back to dashboard
              </Link>
            </div>
          )}
        </main>
      </div>

      <Modal open={pwOpen} onClose={() => { setPwOpen(false); setPwError(''); setPwSuccess(false); }} title="Change password">
        <div className="space-y-3">
          <Field label="Current password">
            <Input
              type="password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              placeholder="Enter current password"
            />
          </Field>
          <Field label="New password" hint="Minimum 6 characters" error={pwError && newPw.length < 6 ? pwError : undefined}>
            <Input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="Min 6 characters"
              error={!!pwError && newPw.length < 6}
              onEnter={handleChangePassword}
            />
          </Field>
          {pwError && (
            <div className="text-xs text-coral bg-coral/10 border border-coral/20 rounded-lg px-3 py-2">{pwError}</div>
          )}
          {pwSuccess && (
            <div className="text-xs text-plum bg-lilac border border-plum/20 rounded-lg px-3 py-2">Password changed successfully.</div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => { setPwOpen(false); setPwError(''); setPwSuccess(false); }}>Cancel</Button>
            <Button onClick={handleChangePassword}>Change password</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
