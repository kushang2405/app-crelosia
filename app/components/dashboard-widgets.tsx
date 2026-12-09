'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { Clock, Pill, DollarSign, TrendingUp, Receipt, ArrowRight } from 'lucide-react';
import { Card, SectionTitle, Badge, AreaChartCard } from './ui';
import type { DB } from '../lib/store';
import { useSettings } from '../lib/settings';

type Props = { db: DB; todays: any[]; petName: (id: string) => string; ownerName: (id: string) => string };

const invTotal = (i: any) =>
  typeof i.total === 'number' && i.total > 0
    ? i.total
    : (i.items || []).reduce((s: number, it: any) => s + (it.qty || 1) * (it.unitPrice || 0), 0) +
      (i.consultantCharge || 0) +
      (i.fileCharge || 0) +
      (i.dripperCharge || 0) +
      (i.injectionCharge || 0) +
      (i.surgeryCharge || 0);

export function computeBI(db: DB, todays: any[]) {
  const t = new Date().toISOString().slice(0, 10);
  const lowStock = db.medStock.filter((m) => m.stock <= m.reorderLevel);
  const revenue = db.invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + invTotal(i), 0);
  const dailyIncome = db.invoices.filter((i) => i.status === 'Paid' && i.date === t).reduce((s, i) => s + invTotal(i), 0);
  const monthlyIncome = db.invoices.filter((i) => {
    if (i.status !== 'Paid') return false;
    const d = new Date(i.date);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).reduce((s, i) => s + invTotal(i), 0);
  const outstanding = db.invoices.filter((i) => i.status === 'Pending' || i.status === 'Overdue').reduce((s, i) => s + invTotal(i), 0);
  const overdue = db.invoices.filter((i) => i.status === 'Overdue');
  const pending = db.invoices.filter((i) => i.status === 'Pending');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyRevenue = months.map((m, i) => {
    const rev = db.invoices.filter((inv) => inv.status === 'Paid' && new Date(inv.date).getMonth() === i)
      .reduce((s, inv) => s + invTotal(inv), 0);
    return { month: m, revenue: rev };
  });
  return { lowStock, revenue, dailyIncome, monthlyIncome, outstanding, overdue, pending, monthlyRevenue };
}

export function TodayAppointmentsWidget({ todays, petName, ownerName }: Props) {
  return (
    <Card className="p-5 flex flex-col justify-between">
      <div>
        <SectionTitle
          title="Today's appointments"
          action={
            <div className="flex items-center gap-2">
              {todays.length > 0 && <span className="tabular-nums text-[11px] text-ink/45">{todays.length} total</span>}
              <Link href="/appointments" className="text-xs text-plum font-semibold flex items-center gap-1 hover:underline">
                Open <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          }
        />
        {todays.length === 0 ? (
          <div className="rounded-2xl bg-canvas/80 border border-ink/[0.05] text-center py-8 text-xs text-ink/50">
            No appointments scheduled today.
          </div>
        ) : (
          <div className="rounded-2xl bg-canvas/70 border border-ink/[0.05] divide-y divide-ink/[0.05] overflow-hidden">
            {todays.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-surface/80 transition-colors">
                <span className="tabular-nums text-[12.5px] font-semibold text-ink w-11 shrink-0">{a.time}</span>
                <div className={`w-[3px] h-8 rounded-full shrink-0 ${
                  a.status === 'Completed' ? 'bg-[#34C759]' :
                  a.status === 'In consultation' ? 'bg-[#FF3B30]' :
                  a.status === 'Checked-in' ? 'bg-[#FF9500]' : 'bg-plum'
                }`} />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium text-ink truncate">{petName(a.petId)} · {a.service}</div>
                  <div className="text-[11px] text-ink/50 truncate">{ownerName(a.ownerId)} · {a.vet}</div>
                </div>
                <Badge status={a.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

export function WaitingQueueWidget({ todays, petName }: { todays: any[]; petName: (id: string) => string }) {
  const waiting = todays.filter((a) => a.status === 'Scheduled');
  return (
    <Card className="p-5 flex flex-col justify-between">
      <div>
        <SectionTitle
          title="Waiting queue"
          action={
            <div className="flex items-center gap-2">
              <span className="tabular-nums text-[11px] text-ink/45">{waiting.length} waiting</span>
              <Link href="/appointments" className="text-xs text-plum font-semibold flex items-center gap-1 hover:underline">
                Open <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          }
        />
        {waiting.length === 0 ? (
          <div className="rounded-2xl bg-canvas/80 border border-ink/[0.05] text-center py-8 text-xs text-ink/50">
            Waiting queue is empty.
          </div>
        ) : (
          <div className="rounded-2xl bg-canvas/70 border border-ink/[0.05] divide-y divide-ink/[0.05] overflow-hidden">
            {waiting.slice(0, 5).map((a, i) => (
              <div key={a.id} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-surface/80 transition-colors">
                <div className="tabular-nums w-6 h-6 rounded-full bg-[#FF9500]/15 text-[#CC7700] dark:text-[#FF9F0A] flex items-center justify-center text-[11px] font-bold shrink-0">
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium text-ink truncate">{petName(a.petId)} · {a.service}</div>
                  <div className="text-[11px] text-ink/50">{a.time} · {a.vet}</div>
                </div>
                <Clock className="w-3.5 h-3.5 text-[#FF9500]" />
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

export function LowStockWidget({ lowStock }: { lowStock: any[] }) {
  return (
    <Card className="p-5 flex flex-col justify-between">
      <div>
        <SectionTitle
          title="Low-stock medicines"
          action={
            <div className="flex items-center gap-2">
              {lowStock.length > 0 && <span className="tabular-nums text-[11px] text-coral font-semibold">{lowStock.length} alerts</span>}
              <Link href="/pharmacy" className="text-xs text-plum font-semibold flex items-center gap-1 hover:underline">
                Open <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          }
        />
        {lowStock.length === 0 ? (
          <div className="rounded-2xl bg-canvas/80 border border-ink/[0.05] text-center py-8 text-xs text-ink/50">
            All pharmacy items well stocked.
          </div>
        ) : (
          <div className="rounded-2xl bg-coral/[0.04] border border-coral/15 divide-y divide-coral/10 overflow-hidden">
            {lowStock.slice(0, 5).map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-3.5 py-2.5">
                <Pill className="w-4 h-4 text-coral shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium text-ink truncate">{m.name}</div>
                  <div className="text-[11px] text-ink/50">{m.stock} {m.unit} left · reorder at {m.reorderLevel}</div>
                </div>
                <span className="tabular-nums text-sm font-semibold text-coral">{m.stock}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

export function RevenueSummaryWidget({ revenue, dailyIncome, monthlyIncome, outstanding }: { revenue: number; dailyIncome: number; monthlyIncome: number; outstanding: number }) {
  const { settings } = useSettings();
  return (
    <Card className="p-5">
      <SectionTitle title="Revenue summary" />
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-plum/[0.07] border border-plum/10 p-3.5">
          <DollarSign className="w-4 h-4 text-plum mb-1.5" />
          <div className="tabular-nums text-[20px] font-semibold tracking-[-0.02em] text-ink">{settings.currencySymbol}{dailyIncome.toLocaleString()}</div>
          <div className="text-[11px] text-ink/55">Daily income</div>
        </div>
        <div className="rounded-2xl bg-plum/[0.07] border border-plum/10 p-3.5">
          <TrendingUp className="w-4 h-4 text-plum mb-1.5" />
          <div className="tabular-nums text-[20px] font-semibold tracking-[-0.02em] text-ink">{settings.currencySymbol}{monthlyIncome.toLocaleString()}</div>
          <div className="text-[11px] text-ink/55">Monthly income</div>
        </div>
        <div className="rounded-2xl bg-canvas/85 border border-ink/[0.06] p-3.5">
          <Receipt className="w-4 h-4 text-ink/50 mb-1.5" />
          <div className="tabular-nums text-[20px] font-semibold tracking-[-0.02em] text-ink">{settings.currencySymbol}{revenue.toLocaleString()}</div>
          <div className="text-[11px] text-ink/55">Total collected</div>
        </div>
        <div className="rounded-2xl bg-[#FF9500]/10 border border-[#FF9500]/20 p-3.5">
          <Clock className="w-4 h-4 text-[#CC7700] dark:text-[#FF9F0A] mb-1.5" />
          <div className="tabular-nums text-[20px] font-semibold tracking-[-0.02em] text-[#B25000] dark:text-[#FF9F0A]">{settings.currencySymbol}{outstanding.toLocaleString()}</div>
          <div className="text-[11px] text-ink/55">Outstanding</div>
        </div>
      </div>
    </Card>
  );
}

export function OutstandingInvoicesWidget({ overdue, pending, ownerName }: { overdue: any[]; pending: any[]; ownerName: (id: string) => string }) {
  const { settings } = useSettings();
  const allOutstanding = [...overdue, ...pending];
  return (
    <Card className="p-5 flex flex-col justify-between">
      <div>
        <SectionTitle
          title="Outstanding invoices"
          action={
            <div className="flex items-center gap-2">
              {allOutstanding.length > 0 && <span className="tabular-nums text-[11px] text-[#CC7700] font-semibold">{allOutstanding.length} open</span>}
              <Link href="/billing" className="text-xs text-plum font-semibold flex items-center gap-1 hover:underline">
                Open <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          }
        />
        {allOutstanding.length === 0 ? (
          <div className="rounded-2xl bg-canvas/80 border border-ink/[0.05] text-center py-8 text-xs text-ink/50">
            All invoices settled.
          </div>
        ) : (
          <div className="rounded-2xl bg-canvas/70 border border-ink/[0.05] divide-y divide-ink/[0.05] overflow-hidden">
            {allOutstanding.slice(0, 5).map((i) => (
              <div key={i.id} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-surface/80 transition-colors">
                <Receipt className="w-4 h-4 text-ink/40 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium text-ink truncate">{i.number} · {ownerName(i.ownerId)}</div>
                  <div className="text-[11px] text-ink/50">{i.date}</div>
                </div>
                <div className="text-right">
                  <div className="tabular-nums text-[13px] font-semibold text-ink">{settings.currencySymbol}{invTotal(i).toFixed(0)}</div>
                  <Badge status={i.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

export function RevenueGraphWidget({ monthlyRevenue }: { monthlyRevenue: { month: string; revenue: number }[] }) {
  const { settings } = useSettings();
  return <AreaChartCard title="Revenue graph (monthly)" data={monthlyRevenue} dataKey="revenue" xKey="month" color={settings.primaryColor || '#4C1D95'} height={240} />;
}

export function BIDashboardGrid({ db, todays, petName, ownerName }: Props) {
  const bi = useMemo(() => computeBI(db, todays), [db, todays]);

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <TodayAppointmentsWidget db={db} todays={todays} petName={petName} ownerName={ownerName} />
        <WaitingQueueWidget todays={todays} petName={petName} />
        <LowStockWidget lowStock={bi.lowStock} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
        <RevenueSummaryWidget revenue={bi.revenue} dailyIncome={bi.dailyIncome} monthlyIncome={bi.monthlyIncome} outstanding={bi.outstanding} />
        <OutstandingInvoicesWidget overdue={bi.overdue} pending={bi.pending} ownerName={ownerName} />
        <RevenueGraphWidget monthlyRevenue={bi.monthlyRevenue} />
      </div>
    </>
  );
}
