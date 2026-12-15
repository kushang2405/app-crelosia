'use client';

import { ReactNode, useEffect, useId } from 'react';
import { LucideIcon, X } from 'lucide-react';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react';
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, AreaChart, Area,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from 'recharts';
import { APPLE_SPRINGS, projectVelocity, useAppleReducedMotion } from '../lib/apple-motion';

/* ---------- Card ---------- */
export function Card({
  children, className = '', hover,
}: { children: ReactNode; className?: string; hover?: boolean }) {
  return (
    <div
      className={`bg-surface rounded-[20px] border border-ink/[0.07] dark:border-white/[0.09] shadow-soft ${
        hover ? 'hv-card hover:border-ink/[0.14] dark:hover:border-white/[0.16]' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

/* ---------- SectionTitle ---------- */
export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3.5">
      <h2 className="apple-heading text-[15px] font-semibold text-ink">{title}</h2>
      {action}
    </div>
  );
}

/* ---------- StatCard ---------- */
export function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'plum',
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  sub?: string;
  tone?: 'plum' | 'coral' | 'amber' | 'sky';
}) {
  const tones: Record<string, string> = {
    plum: 'bg-plum/12 text-plum',
    coral: 'bg-[#FF3B30]/12 text-[#FF3B30]',
    amber: 'bg-[#FF9500]/14 text-[#CC7700] dark:text-[#FF9F0A]',
    sky: 'bg-[#30B0C7]/14 text-[#1E8A9E] dark:text-[#40CBE0]',
  };
  return (
    <div className="hv-card group relative bg-surface rounded-[20px] border border-ink/[0.07] dark:border-white/[0.09] shadow-soft p-4 mb-5 overflow-hidden">
      <div className="flex items-center gap-3.5">
        <div className={`hv-tile w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 ${tones[tone]}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[11.5px] tracking-[0.01em] text-ink/50 font-medium truncate">{label}</div>
          <div className="tabular-nums text-[22px] font-semibold tracking-[-0.02em] text-ink leading-tight mt-0.5">
            {value}
          </div>
          {sub && <div className="text-[11px] text-ink/45 truncate mt-0.5">{sub}</div>}
        </div>
      </div>
    </div>
  );
}

/* ---------- Badge ---------- */
const badgeTones: Record<string, string> = {
  Scheduled: 'bg-[#007AFF]/12 text-[#0066D6] dark:text-[#409CFF]',
  'Checked-in': 'bg-[#FF9500]/14 text-[#B25000] dark:text-[#FF9F0A]',
  'In consultation': 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF6961]',
  Completed: 'bg-[#34C759]/14 text-[#1E7E34] dark:text-[#30D158]',
  Cancelled: 'bg-ink/[0.07] text-ink/55',
  Paid: 'bg-[#34C759]/14 text-[#1E7E34] dark:text-[#30D158]',
  Pending: 'bg-[#FF9500]/14 text-[#B25000] dark:text-[#FF9F0A]',
  Overdue: 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF6961]',
  Refunded: 'bg-ink/[0.07] text-ink/55',
  Active: 'bg-[#34C759]/14 text-[#1E7E34] dark:text-[#30D158]',
  'On leave': 'bg-[#FF9500]/14 text-[#B25000] dark:text-[#FF9F0A]',
  Inactive: 'bg-ink/[0.07] text-ink/55',
  'In progress': 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF6961]',
  'Checked-in boarding': 'bg-plum/12 text-plum',
  BIO: 'bg-[#5856D6]/12 text-[#5856D6] dark:text-[#7D7AFF]',
  CBC: 'bg-[#AF52DE]/12 text-[#9333EA] dark:text-[#BF5AF2]',
  OTHER: 'bg-[#30B0C7]/14 text-[#1E8A9E] dark:text-[#40CBE0]',
  'CANINE FREE T4': 'bg-[#30B0C7]/14 text-[#1E8A9E]',
  'Canine Progesterone': 'bg-[#FF2D55]/12 text-[#D70040]',
  'TROPONIN-I': 'bg-[#FF3B30]/12 text-[#D70015]',
  'CANINE TSH': 'bg-[#34C759]/14 text-[#1E7E34]',
  'CANINE TT4': 'bg-[#007AFF]/12 text-[#0066D6]',
};

export function Badge({ status }: { status: string }) {
  const cls = badgeTones[status] ?? 'bg-ink/[0.07] text-ink/65';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-[0.005em] ${cls}`}>
      {status}
    </span>
  );
}

/* ---------- EmptyState ---------- */
export function EmptyState({ icon: Icon, title, hint, action }: { icon: LucideIcon; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="group flex flex-col items-center justify-center py-14 text-center">
      <div className="hv-tile w-12 h-12 rounded-2xl bg-ink/[0.05] dark:bg-white/[0.08] text-plum flex items-center justify-center mb-3.5">
        <Icon className="w-6 h-6" />
      </div>
      <p className="text-[14px] font-semibold tracking-[-0.01em] text-ink">{title}</p>
      {hint && <p className="text-xs text-ink/50 mt-1 max-w-xs leading-relaxed">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ---------- Button ---------- */
export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  icon: Icon,
  iconRight: IconRight,
  full,
  className = '',
}: {
  children?: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost' | 'outline' | 'danger' | 'soft';
  size?: 'sm' | 'md' | 'lg';
  type?: 'button' | 'submit';
  disabled?: boolean;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  full?: boolean;
  className?: string;
}) {
  const variants = {
    primary: 'bg-plum text-white hover:bg-grape shadow-apple-sm hover:shadow-lift',
    soft: 'bg-lilac text-plum hover:bg-plum hover:text-white',
    ghost: 'text-ink/75 hover:bg-ink/[0.06] dark:hover:bg-white/[0.08] hover:text-ink',
    outline: 'border border-ink/[0.12] dark:border-white/[0.15] text-ink bg-surface hover:bg-ink/[0.03] shadow-apple-sm',
    danger: 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF6961] hover:bg-[#FF3B30] hover:text-white',
  };
  const sizes = {
    sm: 'h-8 px-3.5 text-xs rounded-[10px]',
    md: 'h-9 px-4 text-[13px] rounded-[11px]',
    lg: 'h-11 px-6 text-[14px] rounded-[13px]',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`hv-lift inline-flex items-center justify-center gap-1.5 font-medium outline-none focus-visible:ring-4 focus-visible:ring-plum/20
        ${disabled ? 'opacity-45 cursor-not-allowed pointer-events-none' : ''}
        ${variants[variant]} ${sizes[size]} ${full ? 'w-full' : ''} ${className}`}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" />}
      {children}
      {IconRight && <IconRight className="w-4 h-4 shrink-0 hv-slide" />}
    </button>
  );
}

/* ---------- IconButton ---------- */
export function IconButton({
  icon: Icon,
  onClick,
  label,
  variant = 'ghost',
  size = 'md',
  disabled,
  className = '',
}: {
  icon: LucideIcon;
  onClick?: () => void;
  label: string;
  variant?: 'ghost' | 'soft' | 'outline' | 'danger';
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
}) {
  const variants = {
    ghost: 'text-ink/55 hover:bg-ink/[0.06] dark:hover:bg-white/[0.08] hover:text-ink',
    soft: 'bg-lilac text-plum hover:bg-plum hover:text-white',
    outline: 'border border-ink/[0.12] dark:border-white/[0.14] text-ink/70 bg-surface hover:border-ink/25 hover:text-ink',
    danger: 'text-ink/55 hover:bg-[#FF3B30]/12 hover:text-[#FF3B30]',
  };
  const sizes = { sm: 'w-7 h-7', md: 'w-9 h-9' };
  const icons = { sm: 'w-3.5 h-3.5', md: 'w-4 h-4' };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`hv-icon inline-flex items-center justify-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-plum/20
        ${disabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : ''}
        ${variants[variant]} ${sizes[size]} ${className}`}
    >
      <Icon className={icons[size]} />
    </button>
  );
}

/* ---------- Tabs (Apple floating pill bar with spring-gliding indicator) ---------- */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  size = 'md',
  className = 'mb-5',
}: {
  tabs: { key: T; label: string; icon?: LucideIcon; count?: number }[];
  value: T;
  onChange: (key: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const scopeId = useId();
  const reduced = useAppleReducedMotion();
  const pad = size === 'sm' ? 'px-3 py-1.5 text-xs gap-1.5' : 'px-3.5 py-2 text-[13px] gap-1.5';
  const ico = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  return (
    <div
      role="tablist"
      className={`inline-flex max-w-full gap-1 overflow-x-auto p-1 rounded-[14px] bg-ink/[0.055] dark:bg-white/[0.07] border border-ink/[0.05] dark:border-white/[0.06] [scrollbar-width:thin] ${className}`}
    >
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.key)}
            className={`relative inline-flex items-center shrink-0 rounded-[10px] font-medium whitespace-nowrap outline-none focus-visible:ring-4 focus-visible:ring-plum/20 transition-colors duration-150 active:scale-[0.98] ${pad}
              ${active
                ? 'text-ink font-semibold'
                : 'text-ink/60 hover:text-ink'}`}
          >
            {active && (
              <motion.span
                layoutId={reduced ? undefined : `tabs-pill-${scopeId}`}
                transition={APPLE_SPRINGS.snappy}
                className="absolute inset-0 rounded-[10px] bg-surface shadow-apple-sm border border-ink/[0.04] dark:border-white/[0.08]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {t.icon && <t.icon className={`${ico} shrink-0 ${active ? 'text-plum' : 'text-ink/50'}`} />}
              {t.label}
              {t.count !== undefined && (
                <span
                  className={`tabular-nums ml-0.5 min-w-[18px] px-1.5 rounded-full text-[10.5px] font-semibold leading-[18px]
                    ${active ? 'bg-lilac text-plum' : 'bg-ink/[0.07] text-ink/60'}`}
                >
                  {t.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Modal (Apple Sheet with translucent backdrop + 1:1 grab-handle dismiss) ---------- */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const reduced = useAppleReducedMotion();
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const onSheetDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const projectedY = info.offset.y + projectVelocity(info.velocity.y, 0.992);
    if (projectedY > 120 || info.offset.y > 140) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-start justify-center sm:p-4 overflow-y-auto">
          <motion.div
            key="modal-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reduced ? APPLE_SPRINGS.reduced : { duration: 0.2, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/35 backdrop-blur-[6px]"
            onClick={onClose}
          />
          <motion.div
            key="modal-surface"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 18 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
            transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.sheet}
            drag={reduced ? false : 'y'}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 480 }}
            dragElastic={{ top: 0.08, bottom: 0.4 }}
            onDragEnd={onSheetDragEnd}
            className={`relative w-full ${wide ? 'max-w-4xl' : 'max-w-lg'} sm:mt-10 sm:mb-10 max-h-[92vh] flex flex-col bg-surface rounded-t-[26px] sm:rounded-[22px] shadow-apple-sheet border border-ink/[0.08] dark:border-white/[0.12] overflow-hidden`}
          >
            {/* Mobile iOS grabber handle + draggable sheet header */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="shrink-0 border-b border-ink/[0.06] dark:border-white/[0.08] bg-surface/85 backdrop-blur-xl cursor-grab active:cursor-grabbing select-none"
            >
              <div className="pt-2 pb-0.5 flex justify-center sm:hidden">
                <span className="w-9 h-1 rounded-full bg-ink/20 dark:bg-white/25" />
              </div>
              <div className="flex items-center justify-between px-5 h-12 sm:h-14">
                <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h3>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  aria-label="Close"
                  className="hv-icon w-7 h-7 rounded-full bg-ink/[0.06] dark:bg-white/[0.09] flex items-center justify-center text-ink/55 hover:text-ink hover:bg-ink/[0.12]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="p-5 pb-7 overflow-y-auto flex-1 min-h-0">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Form controls ---------- */
export {
  Field, Input, SearchInput, Textarea, Select, DatePicker, DateInput, TimeInput,
  NumberInput, ColorInput, ImagePicker, Checkbox, Radio, RadioGroup, Switch,
  SegmentedControl, FileInput, inputCls,
} from './form';

/* ---------- Chart Components ---------- */
const CHART_COLORS = ['#4C1D95', '#7C3AED', '#34C759', '#FF9500', '#FF3B30', '#30B0C7', '#AF52DE'];

const tooltipStyle = {
  borderRadius: '14px',
  border: '1px solid rgba(0,0,0,0.08)',
  backgroundColor: 'rgba(255,255,255,0.92)',
  backdropFilter: 'blur(16px)',
  boxShadow: '0 12px 32px -6px rgba(0,0,0,0.14)',
  fontSize: '12px',
  padding: '8px 12px',
} as const;

export function BarChartCard({
  title,
  data,
  dataKey,
  xKey,
  color = '#4C1D95',
  height = 240,
  action,
}: {
  title: string;
  data: Record<string, string | number>[];
  dataKey: string;
  xKey: string;
  color?: string;
  height?: number;
  action?: ReactNode;
}) {
  return (
    <Card className="p-5">
      <SectionTitle title={title} action={action} />
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(134,134,139,0.18)" vertical={false} />
          <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(76,29,149,0.08)' }} />
          <Bar dataKey={dataKey} fill={color} radius={[7, 7, 0, 0]} maxBarSize={44} />
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );
}

export function LineChartCard({
  title,
  data,
  dataKey,
  xKey,
  color = '#4C1D95',
  height = 240,
  action,
}: {
  title: string;
  data: Record<string, string | number>[];
  dataKey: string;
  xKey: string;
  color?: string;
  height?: number;
  action?: ReactNode;
}) {
  return (
    <Card className="p-5">
      <SectionTitle title={title} action={action} />
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(134,134,139,0.18)" vertical={false} />
          <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2.5}
            dot={{ fill: color, r: 3.5 }}
            activeDot={{ r: 5.5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </Card>
  );
}

export function AreaChartCard({
  title,
  data,
  dataKey,
  xKey,
  color = '#4C1D95',
  height = 240,
  action,
}: {
  title: string;
  data: Record<string, string | number>[];
  dataKey: string;
  xKey: string;
  color?: string;
  height?: number;
  action?: ReactNode;
}) {
  const gradId = `grad-${dataKey}-${color.replace('#', '')}`;
  return (
    <Card className="p-5">
      <SectionTitle title={title} action={action} />
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(134,134,139,0.18)" vertical={false} />
          <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2.5}
            fill={`url(#${gradId})`}
            dot={{ fill: color, r: 3.5 }}
            activeDot={{ r: 5.5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </Card>
  );
}

export function DonutChartCard({
  title,
  data,
  height = 240,
  action,
}: {
  title: string;
  data: { name: string; value: number }[];
  height?: number;
  action?: ReactNode;
}) {
  return (
    <Card className="p-5">
      <SectionTitle title={title} action={action} />
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={56}
            outerRadius={84}
            paddingAngle={3}
            dataKey="value"
          >
            {data.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend
            wrapperStyle={{ fontSize: 11 }}
            iconType="circle"
            iconSize={8}
          />
        </PieChart>
      </ResponsiveContainer>
    </Card>
  );
}

export { CHART_COLORS };
