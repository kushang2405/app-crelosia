'use client';

import { ChevronDown, LogOut, KeyRound, Menu, Building2, Check } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import type { User } from '../lib/auth';
import { logout } from '../lib/auth';
import { useHospital } from '../lib/hospital';
import { useBranchView } from '../lib/store';
import { APPLE_SPRINGS, useAppleReducedMotion } from '../lib/apple-motion';

const roleInitials = (name: string) =>
  name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();

export default function Topbar({
  title,
  user,
  onPasswordChange,
  onOpenMobileNav,
}: {
  title: string;
  subtitle?: string;
  user: User;
  onPasswordChange?: () => void;
  onOpenMobileNav?: () => void;
}) {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const [activeBranch, setActiveBranch] = useBranchView();
  const router = useRouter();
  const reduced = useAppleReducedMotion();

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const { branchNames, branchEnabled, hospital } = useHospital();
  const canSwitchBranch =
    branchEnabled &&
    (user.role === 'Super Admin' || user.role === 'Admin' || user.role === 'Clinic Owner') &&
    branchNames.length > 0;
  const branchOptions = ['All branches', ...branchNames];

  const popoverAnim = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: APPLE_SPRINGS.reduced }
    : {
        initial: { opacity: 0, scale: 0.94, y: -4 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.95, y: -3 },
        transition: APPLE_SPRINGS.snappy,
      };

  return (
    <header className="sticky top-0 lg:top-3 z-20 lg:mx-6 lg:mt-3 flex items-center gap-3 px-4 md:px-5 h-14 apple-glass border-b lg:border border-ink/[0.07] dark:border-white/[0.09] lg:rounded-[18px] lg:shadow-apple-sm">
      {onOpenMobileNav && (
        <button
          onClick={onOpenMobileNav}
          className="hv-icon lg:hidden flex items-center justify-center w-8 h-8 rounded-full text-ink/75 hover:bg-ink/[0.06] hover:text-ink shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-[18px] h-[18px]" />
        </button>
      )}

      {/* Mobile shows page title; desktop shows subtle workspace context crumb so title isn't duplicated */}
      <div className="min-w-0 flex items-center gap-2">
        <span className="lg:hidden apple-heading text-[15px] font-semibold text-ink truncate">{title}</span>
        <div className="hidden lg:flex items-center gap-2 text-xs text-ink/50">
          <span className="font-medium text-ink/75 truncate max-w-[220px]">
            {hospital?.name || 'Crelosia Workspace'}
          </span>
          <span className="text-ink/25">/</span>
          <span className="font-semibold text-ink truncate">{title}</span>
        </div>
      </div>

      <div className="flex-1" />

      {/* Branch selector or badge */}
      {canSwitchBranch ? (
        <div className="relative">
          <button
            onClick={() => {
              setBranchMenuOpen((v) => !v);
              setUserMenuOpen(false);
            }}
            className="hv-lift flex items-center gap-1.5 h-8 px-3 rounded-full border border-ink/[0.09] dark:border-white/[0.12] bg-surface/85 hover:bg-surface text-ink text-xs font-medium shadow-apple-sm"
            title="Switch Branch View"
          >
            <Building2 className="w-3.5 h-3.5 text-plum" />
            <span className="font-semibold text-plum truncate max-w-[120px]">{activeBranch}</span>
            <ChevronDown
              className={`w-3 h-3 text-ink/45 transition-transform duration-200 ${
                branchMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <AnimatePresence>
            {branchMenuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setBranchMenuOpen(false)} />
                <motion.div
                  {...popoverAnim}
                  style={{ transformOrigin: 'top right' }}
                  className="apple-popover absolute right-0 top-10 mt-1 w-52 rounded-2xl py-1.5 text-xs z-40"
                >
                  <div className="px-3.5 py-1.5 font-semibold text-ink/45 uppercase tracking-wider text-[10px] border-b border-ink/[0.06] dark:border-white/[0.08]">
                    Select Branch
                  </div>
                  <div className="p-1 space-y-0.5">
                    {branchOptions.map((b) => (
                      <button
                        key={b}
                        onClick={() => {
                          setActiveBranch(b);
                          setBranchMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left transition-colors active:scale-[0.98] ${
                          activeBranch === b
                            ? 'text-plum font-semibold bg-lilac/80 dark:bg-plum/20'
                            : 'text-ink/80 hover:bg-ink/[0.05] dark:hover:bg-white/[0.07]'
                        }`}
                      >
                        <span className="truncate">{b}</span>
                        {activeBranch === b && <Check className="w-3.5 h-3.5 text-plum shrink-0" />}
                      </button>
                    ))}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-lilac/70 dark:bg-plum/20 border border-plum/15 text-[11px] font-medium text-plum">
          <Building2 className="w-3 h-3" />
          <span>{user.branch || branchNames[0] || 'Main Branch'}</span>
        </div>
      )}

      {/* User profile dropdown */}
      <div className="relative">
        <button
          onClick={() => {
            setUserMenuOpen((v) => !v);
            setBranchMenuOpen(false);
          }}
          className="hv-lift flex items-center gap-2 h-8 pl-1 pr-2.5 rounded-full hover:bg-ink/[0.05] dark:hover:bg-white/[0.07]"
        >
          <div className="w-6 h-6 rounded-full bg-plum text-white flex items-center justify-center text-[10px] font-semibold">
            {roleInitials(user.name)}
          </div>
          <span className="hidden md:inline text-[12.5px] font-semibold text-ink tracking-[-0.005em] max-w-[120px] truncate">
            {user.name}
          </span>
          <ChevronDown
            className={`w-3 h-3 text-ink/45 transition-transform duration-200 ${
              userMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <AnimatePresence>
          {userMenuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setUserMenuOpen(false)} />
              <motion.div
                {...popoverAnim}
                style={{ transformOrigin: 'top right' }}
                className="apple-popover absolute right-0 top-10 mt-1 w-64 rounded-2xl py-2 text-sm z-40"
              >
                <div className="px-4 py-2.5 border-b border-ink/[0.06] dark:border-white/[0.08]">
                  <div className="font-semibold text-ink tracking-[-0.005em]">{user.name}</div>
                  <div className="text-[11px] text-ink/55">{user.role}</div>
                  <div className="text-[11px] text-ink/45 mt-0.5 truncate">{user.email}</div>
                  {user.branch && (
                    <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-lilac/80 dark:bg-plum/20 text-[10.5px] font-medium text-plum">
                      <Building2 className="w-3 h-3" />
                      {user.branch}
                    </div>
                  )}
                </div>
                <div className="p-1.5 space-y-0.5">
                  {onPasswordChange && (
                    <button
                      onClick={() => {
                        setUserMenuOpen(false);
                        onPasswordChange();
                      }}
                      className="hv-slide-parent w-full text-left px-3 py-2 rounded-xl hover:bg-ink/[0.05] dark:hover:bg-white/[0.07] text-ink/85 text-[13px] font-medium transition-colors flex items-center gap-2.5 active:scale-[0.98]"
                    >
                      <KeyRound className="w-4 h-4 text-ink/55 hv-slide" /> Change password
                    </button>
                  )}
                  <button
                    onClick={handleLogout}
                    className="hv-slide-parent w-full text-left px-3 py-2 rounded-xl hover:bg-coral/10 text-coral text-[13px] font-medium transition-colors flex items-center gap-2.5 active:scale-[0.98]"
                  >
                    <LogOut className="w-4 h-4 hv-slide" /> Sign out
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
