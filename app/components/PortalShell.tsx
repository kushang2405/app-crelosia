'use client';

import { ReactNode, useState } from 'react';
import {
  Activity, Building2, ChevronDown, KeyRound, LogOut, Menu, X, type LucideIcon,
} from 'lucide-react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { CrelosiaIcon } from './crelosia-logo';
import { APPLE_SPRINGS, projectVelocity, useAppleReducedMotion } from '../lib/apple-motion';
import type { HospitalProfile } from '../lib/hospital';
import type { Owner } from '../lib/api';

export type PortalNavItem<T extends string = string> = {
  id: T;
  label: string;
  section: string;
  icon: LucideIcon;
  badge?: number | string;
};

const initialsFor = (name: string) =>
  name.split(' ').filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'PT';

export default function PortalShell<T extends string>({
  items,
  activeId,
  onSelect,
  title,
  subtitle,
  headerActions,
  hospital,
  owner,
  onPasswordChange,
  onLogout,
  children,
}: {
  items: PortalNavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  title: string;
  subtitle?: string;
  headerActions?: ReactNode;
  hospital: HospitalProfile;
  owner: Owner & { customerId?: string };
  onPasswordChange: () => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const reduced = useAppleReducedMotion();
  const isHuman = hospital.clinicType === 'human';

  const sections = Array.from(new Set(items.map((it) => it.section))).map((secTitle) => ({
    title: secTitle,
    rows: items.filter((it) => it.section === secTitle),
  }));

  const handleDrawerDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const projectedX = info.offset.x + projectVelocity(info.velocity.x, 0.992);
    if (projectedX < -95 || info.offset.x < -110) {
      setMobileOpen(false);
    }
  };

  const popoverAnim = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: APPLE_SPRINGS.reduced }
    : {
        initial: { opacity: 0, scale: 0.94, y: -4 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.95, y: -3 },
        transition: APPLE_SPRINGS.snappy,
      };

  const renderSidebarBody = (instancePrefix: string, showCloseBtn: boolean) => (
    <>
      {/* Clinic / Portal Identity Header */}
      <div className="px-4 pt-4 pb-3 border-b border-ink/[0.06] dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => {
            onSelect(items[0]?.id ?? activeId);
            setMobileOpen(false);
          }}
          className="hv-slide-parent group w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-ink/[0.04] dark:hover:bg-white/[0.06] transition-colors text-left"
        >
          {hospital.logoDataUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={hospital.logoDataUrl}
              alt={hospital.name}
              className="hv-tile w-10 h-10 rounded-[12px] object-contain bg-white shadow-apple-sm p-0.5 shrink-0 border border-ink/[0.06]"
            />
          ) : (
            <CrelosiaIcon className="hv-tile w-10 h-10 shadow-lift-sm shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold tracking-[-0.015em] text-ink truncate">
              {hospital.name}
            </div>
            <div className="text-[11px] text-ink/50 truncate flex items-center gap-1 mt-0.5">
              <Building2 className="w-3 h-3 text-plum shrink-0" />
              <span className="truncate">
                Patient Portal{owner.customerId ? ` · ${owner.customerId}` : ''}
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* Grouped Source List */}
      <nav className="min-h-0 flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
        {sections.map((section) => (
          <div key={section.title}>
            <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink/40">
              {section.title}
            </div>
            <div className="space-y-0.5">
              {section.rows.map((item) => {
                const active = item.id === activeId;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full group relative flex items-center justify-between gap-2.5 px-3 py-2 rounded-[10px] text-[13px] font-medium transition-colors duration-150 active:scale-[0.98] text-left ${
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
                    <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-[17px] h-[17px] shrink-0 transition-transform duration-150 ${
                          active ? 'text-white' : 'text-plum/75 group-hover:text-plum'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && Number(item.badge) > 0 && (
                      <span
                        className={`relative z-10 text-[10.5px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                          active ? 'bg-white/20 text-white' : 'bg-lilac text-plum'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Portal Role Card */}
      <div className="m-3 rounded-2xl bg-ink/[0.035] dark:bg-white/[0.05] border border-ink/[0.06] dark:border-white/[0.08] px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-plum min-w-0">
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[11px] font-semibold truncate">
              {isHuman ? 'Patient Account' : 'Pet Parent'}
            </span>
          </div>
          <span className="text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-lilac text-plum shrink-0">
            {owner.customerId || 'Portal'}
          </span>
        </div>
      </div>

      {showCloseBtn && (
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="hv-icon absolute top-4 right-3.5 w-7 h-7 rounded-full bg-ink/[0.06] hover:bg-ink/[0.12] text-ink/60 flex items-center justify-center"
          aria-label="Close navigation menu"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </>
  );

  return (
    <div className="min-h-screen flex bg-canvas relative">
      {/* Subtle Apple ambient canvas tint */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgb(var(--c-plum)/0.045),transparent_55%)]"
      />

      {/* Desktop macOS inset floating vibrant sidebar */}
      <aside className="hidden lg:flex lg:sticky lg:top-3 lg:m-3 lg:mr-0 h-[calc(100vh-1.5rem)] flex-col w-[248px] shrink-0 rounded-[22px] border border-ink/[0.08] dark:border-white/[0.09] apple-sidebar-glass shadow-soft overflow-hidden">
        {renderSidebarBody('portal-desktop-nav', false)}
      </aside>

      {/* Mobile off-canvas slide drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              key="portal-mobile-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={reduced ? APPLE_SPRINGS.reduced : { duration: 0.22, ease: 'easeOut' }}
              className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm lg:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              key="portal-mobile-drawer"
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
              {renderSidebarBody('portal-mobile-nav', true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="relative flex-1 min-w-0 flex flex-col">
        {/* Topbar matching Admin Panel */}
        <header className="sticky top-0 lg:top-3 z-20 lg:mx-6 lg:mt-3 flex items-center gap-3 px-4 md:px-5 h-14 apple-glass border-b lg:border border-ink/[0.07] dark:border-white/[0.09] lg:rounded-[18px] lg:shadow-apple-sm">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="hv-icon lg:hidden flex items-center justify-center w-8 h-8 rounded-full text-ink/75 hover:bg-ink/[0.06] hover:text-ink shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-[18px] h-[18px]" />
          </button>

          <div className="min-w-0 flex items-center gap-2">
            <span className="lg:hidden apple-heading text-[15px] font-semibold text-ink truncate">{title}</span>
            <div className="hidden lg:flex items-center gap-2 text-xs text-ink/50">
              <span className="font-medium text-ink/75 truncate max-w-[220px]">{hospital.name}</span>
              <span className="text-ink/25">/</span>
              <span className="font-semibold text-ink truncate">{title}</span>
            </div>
          </div>

          <div className="flex-1" />

          {/* User Profile Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((v) => !v)}
              className="hv-lift flex items-center gap-2 h-8 pl-1 pr-2.5 rounded-full hover:bg-ink/[0.05] dark:hover:bg-white/[0.07]"
            >
              <div className="w-6 h-6 rounded-full bg-plum text-white flex items-center justify-center text-[10px] font-semibold">
                {initialsFor(owner.name)}
              </div>
              <span className="hidden md:inline text-[12.5px] font-semibold text-ink tracking-[-0.005em] max-w-[140px] truncate">
                {owner.name}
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
                      <div className="font-semibold text-ink tracking-[-0.005em]">{owner.name}</div>
                      <div className="text-[11px] text-ink/55">
                        {isHuman ? 'Patient Account' : 'Pet Parent'}
                        {owner.customerId ? ` · ${owner.customerId}` : ''}
                      </div>
                      {owner.email && (
                        <div className="text-[11px] text-ink/45 mt-0.5 truncate">{owner.email}</div>
                      )}
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          onPasswordChange();
                        }}
                        className="hv-slide-parent w-full text-left px-3 py-2 rounded-xl hover:bg-ink/[0.05] dark:hover:bg-white/[0.07] text-ink/85 text-[13px] font-medium transition-colors flex items-center gap-2.5 active:scale-[0.98]"
                      >
                        <KeyRound className="w-4 h-4 text-ink/55 hv-slide" /> Change password
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          onLogout();
                        }}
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

        <main className="flex-1 px-4 pt-5 pb-8 sm:px-6 md:px-7 lg:pt-6 lg:pb-10 max-w-[1440px] w-full mx-auto space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h1 className="apple-title text-[24px] sm:text-[28px] font-bold text-ink">{title}</h1>
              {subtitle && <p className="text-[13px] text-ink/50 mt-0.5">{subtitle}</p>}
            </div>
            {headerActions && <div className="flex flex-wrap items-center gap-2">{headerActions}</div>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
