'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, X, Building2 } from 'lucide-react';
import { CrelosiaIcon } from './crelosia-logo';
import { navForContext } from '../lib/platform';
import { useSettings } from '../lib/settings';
import { useFeatures } from '../lib/features';
import { useHospital } from '../lib/hospital';
import { useBranchView } from '../lib/store';
import type { Role } from '../lib/auth';

export default function Sidebar({
  role,
  branch,
  mobileOpen = false,
  onClose,
}: {
  role: Role;
  branch?: string;
  mobileOpen?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const { settings } = useSettings();
  const { features } = useFeatures();
  const { hospital, isHuman, branchNames, branchEnabled } = useHospital();
  const [activeBranch] = useBranchView();

  const canSwitch = role === 'Super Admin' || role === 'Admin' || role === 'Clinic Owner';
  const defaultBranch = branch || branchNames[0] || 'Main Branch';
  const currentBranch = branchEnabled
    ? canSwitch
      ? activeBranch
      : defaultBranch
    : branchNames[0] || 'Main Branch';

  const items = navForContext(role, hospital, features);

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink/30 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
        fixed lg:sticky lg:top-0 inset-y-0 left-0 z-50 lg:z-auto
        h-screen
        flex flex-col w-64 shrink-0 border-r border-line bg-surface
        transform transition-transform duration-300 ease-out-soft
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}
      >
        <div className="border-b border-line p-3">
          <Link
            href="/"
            className="hv-slide-parent group flex flex-col items-center justify-center py-1 text-center"
          >
            {settings.clinicLogo ? (
              <img
                src={settings.clinicLogo}
                alt={settings.clinicName}
                className="hv-tile max-w-[120px] max-h-14 w-auto h-auto rounded-xl object-contain bg-white"
              />
            ) : (
              <CrelosiaIcon className="hv-tile w-12 h-12 shadow-lift-sm mb-1.5" />
            )}
            <span className="text-xs font-bold text-ink truncate max-w-[200px] mt-1">
              {hospital?.name || settings.clinicName || 'Crelosia'}
            </span>
            {branchEnabled && (
              <span className="inline-flex items-center gap-1 text-[10px] text-plum font-medium mt-0.5 px-2 py-0.5 rounded-full bg-lilac/70">
                <Building2 className="w-2.5 h-2.5" />
                {currentBranch}
              </span>
            )}
          </Link>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto py-3 px-3">
          {items.map((item) => {
            const active =
              pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            const Icon = item.DisplayIcon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ease-out-soft hover:translate-x-0.5 ${
                  active
                    ? 'bg-lilac text-plum'
                    : 'text-ink/70 hover:bg-lilac/50 hover:text-plum'
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-plum" />
                )}
                <Icon
                  className={`w-5 h-5 shrink-0 transition-transform duration-200 ease-out-soft group-hover:scale-110 ${
                    active ? 'text-plum' : 'text-ink/45 group-hover:text-plum'
                  }`}
                />
                {item.displayLabel}
              </Link>
            );
          })}
        </nav>

        <div className="m-3 rounded-xl bg-lilac/70 p-3">
          <div className="flex items-center gap-2 text-plum">
            <Activity className="w-4 h-4" />
            <span className="text-xs font-semibold">
              {isHuman ? 'Human Clinic Portal' : 'Veterinary Portal'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-ink/60 leading-relaxed">
            Signed in as <span className="font-semibold text-ink/80">{role}</span>
          </p>
          {branchEnabled && (
            <div className="mt-1 text-[10px] text-ink/50 flex items-center gap-1">
              <Building2 className="w-3 h-3 text-plum" />
              <span>{currentBranch}</span>
            </div>
          )}
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="lg:hidden absolute top-3 right-3 w-8 h-8 rounded-lg hover:bg-lilac text-ink/60 flex items-center justify-center"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </aside>
    </>
  );
}
