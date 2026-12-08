'use client';

import { ChevronDown, LogOut, KeyRound, Menu, Building2, Check } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { User } from '../lib/auth';
import { logout } from '../lib/auth';
import { useHospital } from '../lib/hospital';
import { useBranchView } from '../lib/store';

const roleInitials = (name: string) =>
  name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();

export default function Topbar({
  title,
  subtitle,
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

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const { branchNames, branchEnabled } = useHospital();
  const canSwitchBranch =
    branchEnabled &&
    (user.role === 'Super Admin' || user.role === 'Admin' || user.role === 'Clinic Owner') &&
    branchNames.length > 0;
  const branchOptions = ['All branches', ...branchNames];

  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 px-4 md:px-6 h-16 bg-surface/90 backdrop-blur border-b border-line">
      {onOpenMobileNav && (
        <button
          onClick={onOpenMobileNav}
          className="lg:hidden flex items-center justify-center w-9 h-9 rounded-lg text-ink/70 hover:bg-lilac hover:text-plum shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
      )}
      <div className="min-w-0">
        <h1 className="text-[15px] font-semibold text-ink truncate">{title}</h1>
        {subtitle && <p className="text-[11px] text-ink/50 truncate">{subtitle}</p>}
      </div>

      <div className="flex-1" />

      {/* Branch selector or badge */}
      {canSwitchBranch ? (
        <div className="relative">
          <button
            onClick={() => setBranchMenuOpen((v) => !v)}
            className="flex items-center gap-2 h-9 px-3 rounded-lg border border-line bg-canvas/60 hover:bg-lilac/40 hover:border-plum/30 text-ink text-xs font-medium transition-all"
            title="Switch Branch View"
          >
            <Building2 className="w-3.5 h-3.5 text-plum" />
            <span className="hidden sm:inline text-ink/70">Branch:</span>
            <span className="font-semibold text-plum truncate max-w-[120px]">{activeBranch}</span>
            <ChevronDown
              className={`w-3 h-3 text-ink/40 transition-transform duration-200 ${
                branchMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {branchMenuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setBranchMenuOpen(false)} />
              <div className="absolute right-0 top-11 mt-1 w-48 rounded-xl bg-surface border border-line shadow-soft py-1.5 text-xs z-40 animate-popIn">
                <div className="px-3 py-1.5 font-semibold text-ink/40 uppercase tracking-wider text-[10px] border-b border-line">
                  Select Branch
                </div>
                {branchOptions.map((b) => (
                  <button
                    key={b}
                    onClick={() => {
                      setActiveBranch(b);
                      setBranchMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-lilac/50 transition-colors ${
                      activeBranch === b ? 'text-plum font-semibold bg-lilac/30' : 'text-ink/80'
                    }`}
                  >
                    <span>{b}</span>
                    {activeBranch === b && <Check className="w-3.5 h-3.5 text-plum" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-lilac/50 border border-plum/10 text-[11px] font-medium text-plum">
          <Building2 className="w-3.5 h-3.5" />
          <span>{user.branch || branchNames[0] || 'Main Branch'}</span>
        </div>
      )}

      {/* User profile dropdown */}
      <div className="relative">
        <button
          onClick={() => setUserMenuOpen((v) => !v)}
          className="hv-lift flex items-center gap-2 h-9 pl-1 pr-2 rounded-lg hover:bg-lilac"
        >
          <div className="w-7 h-7 rounded-full bg-coral/20 text-coral flex items-center justify-center text-xs font-semibold">
            {roleInitials(user.name)}
          </div>
          <div className="hidden md:block text-left leading-tight">
            <div className="text-sm font-medium text-ink">{user.name}</div>
            <div className="text-[10px] text-ink/50">{user.role}</div>
          </div>
          <ChevronDown
            className={`w-3.5 h-3.5 text-ink/50 transition-transform duration-200 ${
              userMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {userMenuOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setUserMenuOpen(false)} />
            <div className="absolute right-0 top-11 mt-1 w-64 rounded-xl bg-surface border border-line shadow-soft py-2 text-sm z-40 animate-popIn">
              <div className="px-3 py-2 border-b border-line">
                <div className="font-medium text-ink">{user.name}</div>
                <div className="text-[11px] text-ink/50">{user.role}</div>
                <div className="text-[11px] text-ink/40 mt-0.5">{user.email}</div>
                {user.branch && (
                  <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-lilac text-[10px] font-medium text-plum">
                    <Building2 className="w-3 h-3" />
                    {user.branch}
                  </div>
                )}
              </div>
              {onPasswordChange && (
                <button
                  onClick={() => {
                    setUserMenuOpen(false);
                    onPasswordChange();
                  }}
                  className="hv-slide-parent w-full text-left px-3 py-2 hover:bg-lilac hover:text-plum text-ink/80 transition-colors duration-150 flex items-center gap-2"
                >
                  <KeyRound className="w-4 h-4 hv-slide" /> Change password
                </button>
              )}
              <button
                onClick={handleLogout}
                className="hv-slide-parent w-full text-left px-3 py-2 hover:bg-coral/10 text-coral font-medium transition-colors duration-150 flex items-center gap-2"
              >
                <LogOut className="w-4 h-4 hv-slide" /> Sign out
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
