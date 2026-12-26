'use client';

import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { PawPrint, UserRound, AlertTriangle, Users, Hotel, FileText, Sparkles, CalendarDays, Wallet } from 'lucide-react';
import Shell from './components/Shell';
import { BIDashboardGrid } from './components/dashboard-widgets';
import { useDB, today } from './lib/store';
import { useAuth } from './lib/auth';
import { useHospital } from './lib/hospital';
import { useFeatures } from './lib/features';
import { canAccessModule, navForContext } from './lib/platform';
import { useSettings } from './lib/settings';
import { countsAsRevenue, invoiceTotals } from './lib/helpers';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
};

const formatDate = () =>
  new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { isHuman, hospital } = useHospital();
  const { features } = useFeatures();
  const { settings } = useSettings();
  const { db } = useDB();
  const t = today();

  const isPatient = user?.accountType === 'patient' || user?.role === 'Pet Owner';
  const isRoot = Boolean(user?.isRootSuperAdmin);
  const dashboardBlocked = Boolean(
    user && !isRoot && !isPatient && !canAccessModule(user.role, 'dashboard', user.pagePermissions),
  );

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (isRoot) {
      router.replace('/superadmin');
    } else if (isPatient) {
      router.replace('/portal');
    } else if (dashboardBlocked && user) {
      const allowedNav = navForContext(user.role, hospital, features, user.pagePermissions);
      const fallback = allowedNav.find((item) => item.href !== '/')?.href || '/attendance';
      router.replace(fallback);
    }
  }, [loading, user, dashboardBlocked, isPatient, isRoot, hospital, features, router]);

  const stats = useMemo(() => {
    if (!db) return null;
    const todays = db.appointments.filter((a) => a.date === t).sort((a, b) => a.time.localeCompare(b.time));
    let revenue = 0;
    let pendingRev = 0;
    db.invoices.forEach((inv) => {
      if (!countsAsRevenue(inv)) return;
      const totals = invoiceTotals(inv);
      revenue += totals.amountPaid;
      if (totals.balance > 0) {
        pendingRev += totals.balance;
      }
    });
    return {
      todays,
      revenue: Math.round(revenue * 100) / 100,
      pendingRev: Math.round(pendingRev * 100) / 100,
      lowStock: db.medStock.filter((m) => m.stock <= m.reorderLevel),
      pets: db.pets.length,
      owners: db.owners.length,
      boarding: db.boarding.filter((b) => b.status === 'Checked-in').length,
      prescriptions: db.prescriptions.length,
      staff: db.staff.length,
      activeStaff: db.staff.filter((s) => s.status === 'Active').length,
    };
  }, [db, t]);

  if (!loading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <div className="text-sm text-ink/50">Redirecting to sign in...</div>
      </div>
    );
  }

  if (loading || !db || !stats || dashboardBlocked || isRoot || !user) {
    return (
      <Shell title="Dashboard">
        <div className="text-sm text-ink/50">Loading clinic data…</div>
      </Shell>
    );
  }

  const petName = (id: string) => db.pets.find((p) => p.id === id)?.name ?? 'Unknown';
  const ownerName = (id: string) => db.owners.find((o) => o.id === id)?.name ?? 'Unknown';
  const showBoarding = !isHuman && hospital?.allowedPages?.boarding !== false;

  const metricCards = [
    {
      icon: isHuman ? UserRound : PawPrint,
      label: isHuman ? 'Registered Patients' : 'Patients & Pets',
      value: stats.pets,
      sub: isHuman ? `${stats.todays.length} scheduled today` : `${stats.owners} pet parents`,
      toneClass: 'bg-plum/12 text-plum',
    },
    {
      icon: Users,
      label: 'Clinical Team',
      value: stats.staff,
      sub: `${stats.activeStaff} active on roster`,
      toneClass: 'bg-[#30B0C7]/15 text-[#1E8A9E] dark:text-[#40CBE0]',
    },
    {
      icon: AlertTriangle,
      label: 'Low Stock Alerts',
      value: stats.lowStock.length,
      sub: stats.lowStock.length === 0 ? 'Inventory healthy' : 'Below reorder level',
      toneClass: stats.lowStock.length > 0 ? 'bg-[#FF3B30]/12 text-[#FF3B30]' : 'bg-[#34C759]/14 text-[#1E7E34]',
    },
    showBoarding
      ? {
          icon: Hotel,
          label: 'Active Boarding',
          value: stats.boarding,
          sub: 'Currently checked in',
          toneClass: 'bg-[#FF9500]/14 text-[#B25000] dark:text-[#FF9F0A]',
        }
      : {
          icon: FileText,
          label: 'OPD & Prescriptions',
          value: stats.prescriptions,
          sub: 'Total digital Rx issued',
          toneClass: 'bg-[#5856D6]/12 text-[#5856D6] dark:text-[#7D7AFF]',
        },
  ];

  return (
    <Shell title="System Overview" subtitle={`${greeting()}, ${user.name.split(' ')[0]} · ${formatDate()}`}>
      {/* Apple Health / Wallet style Hero Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-5">
        {/* Hero Clinic Pulse Card */}
        <div className="lg:col-span-5 relative overflow-hidden rounded-[24px] bg-gradient-to-br from-plum via-plum to-grape text-white p-6 shadow-lift flex flex-col justify-between min-h-[210px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full bg-white/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-10 w-44 h-44 rounded-full bg-iris/35 blur-2xl"
          />

          <div className="relative flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/15 text-[11px] font-semibold tracking-wide">
              <Sparkles className="w-3 h-3" />
              {hospital?.name || 'Clinic Pulse'}
            </span>
            <span className="text-[11px] text-white/75 font-medium">Live overview</span>
          </div>

          <div className="relative my-4">
            <div className="text-xs text-white/75 font-medium">Total Collected Revenue</div>
            <div className="tabular-nums text-[32px] sm:text-[36px] font-bold tracking-[-0.03em] leading-tight mt-0.5">
              {settings.currencySymbol}{stats.revenue.toLocaleString()}
            </div>
          </div>

          <div className="relative grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] text-white/75">
                <CalendarDays className="w-3.5 h-3.5" /> Today&apos;s Visits
              </div>
              <div className="tabular-nums text-lg font-semibold mt-0.5">{stats.todays.length}</div>
            </div>
            <div className="rounded-2xl bg-white/12 backdrop-blur-md border border-white/15 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] text-white/75">
                <Wallet className="w-3.5 h-3.5" /> Pending Dues
              </div>
              <div className="tabular-nums text-lg font-semibold mt-0.5">
                {settings.currencySymbol}{stats.pendingRev.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* 2x2 Apple Health Metric Tiles */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {metricCards.map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.label}
                className="hv-card group bg-surface rounded-[22px] border border-ink/[0.07] dark:border-white/[0.09] shadow-soft p-5 flex flex-col justify-between min-h-[100px]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-ink/55">{m.label}</span>
                  <div className={`hv-tile w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${m.toneClass}`}>
                    <Icon className="w-[18px] h-[18px]" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="tabular-nums text-[26px] font-bold tracking-[-0.025em] text-ink leading-none">
                    {m.value.toLocaleString()}
                  </div>
                  <div className="text-[11.5px] text-ink/50 mt-1.5">{m.sub}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <BIDashboardGrid db={db} todays={stats.todays} petName={petName} ownerName={ownerName} />
    </Shell>
  );
}
