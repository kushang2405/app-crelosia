'use client';

import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { PawPrint, UserRound, AlertTriangle, TrendingUp, Users, Hotel, FileText } from 'lucide-react';
import Shell from './components/Shell';
import { StatCard } from './components/ui';
import { BIDashboardGrid } from './components/dashboard-widgets';
import { useDB, today } from './lib/store';
import { useAuth } from './lib/auth';
import { useHospital } from './lib/hospital';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
};

const formatDate = () =>
  new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

const sumItems = (items: { qty: number; unitPrice: number }[]) =>
  items.reduce((s, it) => s + it.qty * it.unitPrice, 0);

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { isHuman, hospital } = useHospital();
  const { db } = useDB();
  const t = today();

  const isStaff = user?.role === 'Staff';
  const isPatient = user?.accountType === 'patient' || user?.role === 'Pet Owner';
  const isRoot = Boolean(user?.isRootSuperAdmin);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (isRoot) {
      router.replace('/superadmin');
    } else if (isPatient) {
      router.replace('/portal');
    } else if (isStaff) {
      router.replace('/attendance');
    }
  }, [loading, user, isStaff, isPatient, isRoot, router]);

  const stats = useMemo(() => {
    if (!db) return null;
    const todays = db.appointments.filter((a) => a.date === t).sort((a, b) => a.time.localeCompare(b.time));
    const paid = db.invoices.filter((i) => i.status === 'Paid');
    const open = db.invoices.filter((i) => i.status === 'Pending' || i.status === 'Overdue');
    return {
      todays,
      revenue: paid.reduce((s, i) => s + sumItems(i.items), 0),
      pendingRev: open.reduce((s, i) => s + sumItems(i.items), 0),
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

  if (loading || !db || !stats || isStaff || isRoot || !user) {
    return (
      <Shell title="Dashboard">
        <div className="text-sm text-ink/50">Loading clinic data…</div>
      </Shell>
    );
  }

  const petName = (id: string) => db.pets.find((p) => p.id === id)?.name ?? 'Unknown';
  const ownerName = (id: string) => db.owners.find((o) => o.id === id)?.name ?? 'Unknown';
  const showBoarding = !isHuman && hospital?.allowedPages?.boarding !== false;

  return (
    <Shell title="System Overview" subtitle={isHuman ? 'Full medical clinic overview' : 'Full clinic overview'}>
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-ink">{greeting()}, {user.name.split(' ')[0]}</h2>
        <p className="text-sm text-ink/50">{formatDate()}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
        <StatCard icon={Users} label="Staff" value={stats.staff} sub={`${stats.activeStaff} active`} tone="sky" />
        <StatCard
          icon={isHuman ? UserRound : PawPrint}
          label="Patients"
          value={stats.pets}
          sub={isHuman ? `${stats.todays.length} appts today` : `${stats.owners} owners`}
          tone="amber"
        />
        <StatCard icon={TrendingUp} label="Revenue (paid)" value={stats.revenue.toLocaleString()} sub={`${stats.pendingRev.toLocaleString()} pending`} tone="coral" />
        <StatCard icon={AlertTriangle} label="Low stock" value={stats.lowStock.length} sub="Items" tone="coral" />
        {showBoarding ? (
          <StatCard icon={Hotel} label="Boarding" value={stats.boarding} sub="In house" tone="plum" />
        ) : (
          <StatCard icon={FileText} label="OPD & Rx" value={stats.prescriptions} sub="Total prescriptions" tone="plum" />
        )}
      </div>
      <BIDashboardGrid db={db} todays={stats.todays} petName={petName} ownerName={ownerName} />
    </Shell>
  );
}
