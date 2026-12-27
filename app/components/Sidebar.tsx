'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, X, Building2 } from 'lucide-react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { CrelosiaIcon } from './crelosia-logo';
import { navForContext, type Module, type PagePermissionsMap } from '../lib/platform';
import { useSettings } from '../lib/settings';
import { useFeatures } from '../lib/features';
import { useHospital } from '../lib/hospital';
import { useBranchView } from '../lib/store';
import { APPLE_SPRINGS, projectVelocity, useAppleReducedMotion } from '../lib/apple-motion';
import type { Role } from '../lib/auth';

const SECTION_ORDER: { title: string; modules: Module[] }[] = [
  { title: 'Overview', modules: ['dashboard'] },
  { title: 'Clinical Care', modules: ['patients', 'appointments', 'prescriptions', 'vaccinations', 'surgeries'] },
  { title: 'Diagnostics & Records', modules: ['labTests', 'radiology', 'reports', 'certificates'] },
  { title: 'Operations & Billing', modules: ['pharmacy', 'grooming', 'boarding', 'billing', 'analytics'] },
  { title: 'Team & Settings', modules: ['staff', 'attendance', 'leaves', 'branches', 'settings'] },
];

export default function Sidebar({
  role,
  branch,
  pagePermissions,
  mobileOpen = false,
  onClose,
}: {
  role: Role;
  branch?: string;
  pagePermissions?: PagePermissionsMap | null;
  mobileOpen?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const { settings } = useSettings();
  const { features } = useFeatures();
  const { hospital, isHuman, branchNames, branchEnabled } = useHospital();
  const [activeBranch] = useBranchView();
  const reduced = useAppleReducedMotion();

  const canSwitch = role === 'Super Admin' || role === 'Admin' || role === 'Clinic Owner';
  const defaultBranch = branch || branchNames[0] || 'Main Branch';
  const currentBranch = branchEnabled
    ? canSwitch
      ? activeBranch
      : defaultBranch
    : branchNames[0] || 'Main Branch';

  const items = navForContext(role, hospital, features, pagePermissions);

  const grouped = SECTION_ORDER.map((sec) => ({
    title: sec.title,
    rows: items.filter((it) => sec.modules.includes(it.module)),
  })).filter((g) => g.rows.length > 0);

  const handleDrawerDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!onClose) return;
    const projectedX = info.offset.x + projectVelocity(info.velocity.x, 0.992);
    if (projectedX < -95 || info.offset.x < -110) {
      onClose();
    }
  };

  const renderSidebarBody = (instancePrefix: string, showCloseBtn: boolean) => (
    <>
      {/* macOS App Sidebar Identity Header */}
      <div className="px-4 pt-4 pb-3 border-b border-ink/[0.06] dark:border-white/[0.08]">
        <Link
          href="/"
          className="hv-slide-parent group flex items-center gap-3 p-2 rounded-2xl hover:bg-ink/[0.04] dark:hover:bg-white/[0.06] transition-colors"
        >
          {settings.clinicLogo ? (
            <img
              src={settings.clinicLogo}
              alt={settings.clinicName}
              className="hv-tile w-10 h-10 rounded-[12px] object-contain bg-white shadow-apple-sm p-0.5 shrink-0 border border-ink/[0.06]"
            />
          ) : (
            <CrelosiaIcon className="hv-tile w-10 h-10 shadow-lift-sm shrink-0" />
          )}
          <div className="min-w-0 flex-1 text-left">
            <div className="text-[13.5px] font-semibold tracking-[-0.015em] text-ink truncate">
              {hospital?.name || settings.clinicName || 'Crelosia'}
            </div>
            <div className="text-[11px] text-ink/50 truncate flex items-center gap-1 mt-0.5">
              <Building2 className="w-3 h-3 text-plum shrink-0" />
              <span className="truncate">{branchEnabled ? currentBranch : isHuman ? 'Medical Clinic' : 'Veterinary Clinic'}</span>
            </div>
          </div>
        </Link>
      </div>

      {/* macOS Finder-style Grouped Source List */}
      <nav className="min-h-0 flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
        {grouped.map((section) => (
          <div key={section.title}>
            <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink/40">
              {section.title}
            </div>
            <div className="space-y-0.5">
              {section.rows.map((item) => {
                const active =
                  pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
                const Icon = item.DisplayIcon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`group relative flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13px] font-medium transition-colors duration-150 active:scale-[0.98] ${
                      active
                        ? 'text-white font-semibold'
                        : 'text-ink/75 hover:text-ink hover:bg-ink/[0.045] dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={reduced ? undefined : `${instancePrefix}-active-pill`}
                        transition={APPLE_SPRINGS.snappy}
                        className="absolute inset-0 rounded-[10px] bg-plum shadow-lift-sm -z-0"
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-[17px] h-[17px] shrink-0 transition-transform duration-150 ${
                        active ? 'text-white' : 'text-plum/75 group-hover:text-plum'
                      }`}
                    />
                    <span className="relative z-10 truncate">{item.displayLabel}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Portal Role Card */}
      <div className="m-3 rounded-2xl bg-ink/[0.035] dark:bg-white/[0.05] border border-ink/[0.06] dark:border-white/[0.08] px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-plum">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[11px] font-semibold">
              {isHuman ? 'Human Clinic' : 'Veterinary'}
            </span>
          </div>
          <span className="text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-lilac text-plum">
            {role}
          </span>
        </div>
      </div>

      {showCloseBtn && onClose && (
        <button
          onClick={onClose}
          className="hv-icon absolute top-4 right-3.5 w-7 h-7 rounded-full bg-ink/[0.06] hover:bg-ink/[0.12] text-ink/60 flex items-center justify-center"
          aria-label="Close menu"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </>
  );

  return (
    <>
      {/* Desktop macOS inset floating vibrant sidebar */}
      <aside className="hidden lg:flex lg:sticky lg:top-3 lg:m-3 lg:mr-0 h-[calc(100vh-1.5rem)] flex-col w-[248px] shrink-0 rounded-[22px] border border-ink/[0.08] dark:border-white/[0.09] apple-sidebar-glass shadow-soft overflow-hidden">
        {renderSidebarBody('desktop-nav', false)}
      </aside>

      {/* Mobile 1:1 pointer-draggable drawer with velocity projection & rubber-band */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              key="mobile-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={reduced ? APPLE_SPRINGS.reduced : { duration: 0.22, ease: 'easeOut' }}
              className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm lg:hidden"
              onClick={onClose}
            />
            <motion.aside
              key="mobile-drawer"
              initial={reduced ? { opacity: 0 } : { x: -272 }}
              animate={reduced ? { opacity: 1 } : { x: 0 }}
              exit={reduced ? { opacity: 0 } : { x: -272 }}
              transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.sheet}
              drag={reduced ? false : 'x'}
              dragConstraints={{ left: -272, right: 0 }}
              dragElastic={{ left: 0.04, right: 0.18 }}
              onDragEnd={handleDrawerDragEnd}
              className="fixed inset-y-0 left-0 z-50 h-screen flex flex-col w-[264px] shrink-0 border-r border-ink/[0.08] dark:border-white/[0.1] apple-sidebar-glass shadow-apple-sheet lg:hidden touch-pan-y"
            >
              {renderSidebarBody('mobile-nav', true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
