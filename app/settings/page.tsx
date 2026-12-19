'use client';

import { useEffect, useState } from 'react';
import {
  Check, Sun, Moon, Building, Save, AlertCircle, DollarSign, Link2, Copy, Clock, Plus, X, MapPin,
} from 'lucide-react';
import Shell from '../components/Shell';
import { Card, SectionTitle, Button, Tabs } from '../components/ui';
import { Switch } from '../components/form';
import { useSettings, CURRENCY_SYMBOLS, type ClinicSettings } from '../lib/settings';
import { useHospital, type HospitalProfile } from '../lib/hospital';
import { authFetch } from '../lib/auth';
import { confirmAction } from '../lib/helpers';

type Tab = 'themes' | 'currencies' | 'location' | 'booking';

const DEFAULT_BOOKING_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00',
  '16:00', '16:30', '17:00', '17:30', '18:00',
];

function slugifyClinic(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export default function SettingsPage() {
  const { settings, update: applySettings, reset: resetSettings } = useSettings();
  const { hospital, updateHospital } = useHospital();
  const [draft, setDraft] = useState<ClinicSettings | null>(null);
  const current = draft ?? settings;
  const [saved, setSaved] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [origin, setOrigin] = useState('');
  const [tab, setTab] = useState<Tab>('themes');

  const patientSignupEnabled = hospital?.features?.patientSignup !== false;

  // Online Booking & Slots draft (only used when patientSignupEnabled is true)
  const [bookingEnabled, setBookingEnabled] = useState(true);
  const [slotTimes, setSlotTimes] = useState<string[]>(DEFAULT_BOOKING_SLOTS);
  const [slugDraft, setSlugDraft] = useState('');
  const [newSlotTime, setNewSlotTime] = useState('14:00');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingSaved, setBookingSaved] = useState(false);
  const [bookingErr, setBookingErr] = useState('');

  // Clinic Location & Attendance Geo-Fence draft
  const [locAddress, setLocAddress] = useState('');
  const [locLat, setLocLat] = useState('');
  const [locLon, setLocLon] = useState('');
  const [locRadius, setLocRadius] = useState('300');
  const [locBusy, setLocBusy] = useState(false);
  const [locSaved, setLocSaved] = useState(false);
  const [locErr, setLocErr] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!hospital) return;
    setBookingEnabled(hospital.bookingConfig?.enabled !== false);
    setSlotTimes(
      Array.isArray(hospital.bookingConfig?.slotTimes) && hospital.bookingConfig.slotTimes.length > 0
        ? [...hospital.bookingConfig.slotTimes]
        : [...DEFAULT_BOOKING_SLOTS],
    );
    setSlugDraft(hospital.slug || slugifyClinic(hospital.name || ''));
    setLocAddress(hospital.address || '');
    setLocLat(typeof hospital.latitude === 'number' && Number.isFinite(hospital.latitude) ? String(hospital.latitude) : '');
    setLocLon(typeof hospital.longitude === 'number' && Number.isFinite(hospital.longitude) ? String(hospital.longitude) : '');
    setLocRadius(String(hospital.attendanceRadiusMeters || 300));
  }, [hospital]);

  useEffect(() => {
    if (!patientSignupEnabled && tab === 'booking') {
      setTab('themes');
    }
  }, [patientSignupEnabled, tab]);

  const effectiveSlug = slugifyClinic(slugDraft || hospital?.slug || hospital?.name || settings.clinicName || '');
  const signupPath = effectiveSlug ? `/${effectiveSlug}/signup` : '';
  const signupUrl = signupPath ? `${origin}${signupPath}` : '';

  const copySignupLink = () => {
    if (!signupUrl) return;
    navigator.clipboard?.writeText(signupUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const set = (k: keyof ClinicSettings, v: string | boolean) => {
    setDraft((d) => ({ ...(d ?? settings), [k]: v }));
    setSaved(false);
    // Appearance is applied live so the effect is visible while choosing.
    if (k === 'theme' || k === 'fontSize') {
      applySettings({ [k]: v } as Partial<ClinicSettings>);
    }
  };

  const save = () => {
    if (draft) applySettings(draft);
    setDraft(null);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const restoreDefaults = async () => {
    if (!await confirmAction('Restore all settings to their defaults? Your customisations will be lost.', 'Restore Defaults')) return;
    resetSettings();
    setDraft(null);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const saveBookingConfig = async () => {
    setBookingErr('');
    setBookingSaved(false);
    setBookingBusy(true);
    try {
      const updated = (await authFetch('/hospital/booking-config', {
        method: 'PUT',
        body: JSON.stringify({
          slug: effectiveSlug,
          bookingConfig: {
            enabled: bookingEnabled,
            slotTimes,
          },
        }),
      })) as HospitalProfile;
      updateHospital(updated);
      setBookingSaved(true);
      setTimeout(() => setBookingSaved(false), 2500);
    } catch (err) {
      setBookingErr((err as Error).message || 'Could not save online booking settings.');
    } finally {
      setBookingBusy(false);
    }
  };

  const saveLocationConfig = async () => {
    setLocErr('');
    setLocSaved(false);
    setLocBusy(true);
    try {
      const updated = (await authFetch('/hospital/location', {
        method: 'PUT',
        body: JSON.stringify({
          address: locAddress.trim(),
          latitude: locLat.trim() === '' ? null : Number(locLat),
          longitude: locLon.trim() === '' ? null : Number(locLon),
          attendanceRadiusMeters: Math.max(10, Number(locRadius) || 300),
        }),
      })) as HospitalProfile;
      updateHospital(updated);
      applySettings({ address: updated.address });
      setLocSaved(true);
      setTimeout(() => setLocSaved(false), 2500);
    } catch (err) {
      setLocErr((err as Error).message || 'Could not save clinic location & geo-fence.');
    } finally {
      setLocBusy(false);
    }
  };

  const dirty = draft !== null;

  const tabs: { key: Tab; label: string; icon: typeof Sun }[] = [
    { key: 'themes', label: 'Themes', icon: Sun },
    { key: 'currencies', label: 'Currencies', icon: DollarSign },
    { key: 'location', label: 'Location & Geo-Fence', icon: MapPin },
    ...(patientSignupEnabled ? [{ key: 'booking' as const, label: 'Online Booking & Slots', icon: Clock }] : []),
  ];

  return (
    <Shell module="settings" title="Administration" subtitle="Clinic configuration">
      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'themes' && (
        <Card className="p-5">
          <SectionTitle title="Theme & appearance" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { name: 'Light (Default)', value: 'light', icon: Sun, bg: 'bg-[#F5F5F7]', text: 'text-ink', border: 'border-line' },
              { name: 'Dark', value: 'dark', icon: Moon, bg: 'bg-[#1C1C1E]', text: 'text-white', border: 'border-white/10' },
              { name: 'Violet (Crelosia)', value: 'plum', icon: Building, bg: 'bg-[#4C1D95]/15', text: 'text-[#4C1D95]', border: 'border-[#4C1D95]/25' },
              { name: 'Coral', value: 'coral', icon: Building, bg: 'bg-[#E15B41]/15', text: 'text-[#E15B41]', border: 'border-[#E15B41]/25' },
            ].map((theme) => (
              <button key={theme.value} onClick={() => set('theme', theme.value)}
                className={`rounded-2xl p-5 border-2 transition-all text-center ${current.theme === theme.value ? 'border-plum ring-2 ring-lilac' : 'border-line hover:border-plum/30'}`}>
                <div className={`w-full h-20 rounded-xl border ${theme.bg} ${theme.text} ${theme.border} flex items-center justify-center mb-3`}>
                  <theme.icon className="w-8 h-8" />
                </div>
                <div className="text-sm font-medium text-ink">{theme.name}</div>
                {current.theme === theme.value && <div className="text-[10px] text-plum mt-1">Currently active</div>}
              </button>
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-line">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold text-ink">Color palette preview</h4>
              <span className="text-[11px] text-ink/50">Changes apply live across the entire app</span>
            </div>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
              {[
                { name: 'Primary', var: '--c-plum' },
                { name: 'Deep', var: '--c-grape' },
                { name: 'Accent', var: '--c-iris' },
                { name: 'Tint', var: '--c-lilac' },
                { name: 'Coral', color: '#f17f65' },
                { name: 'Info', color: '#0ea5e9' },
              ].map((c) => (
                <div key={c.name} className="rounded-xl overflow-hidden border border-line">
                  <div className="h-12" style={c.var ? { backgroundColor: `rgb(var(${c.var}))` } : { backgroundColor: c.color }} />
                  <div className="p-2"><div className="text-[10px] font-medium text-ink">{c.name}</div></div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {tab === 'currencies' && (
        <Card className="p-5">
          <SectionTitle title="Currency settings" />
          <p className="text-sm text-ink/60 mb-4">Choose the one currency used across the app.</p>
          <div className="space-y-2">
            {Object.entries(CURRENCY_SYMBOLS).map(([code, symbol]) => (
              <div key={code} className="flex items-center gap-3 p-3 rounded-xl border border-line">
                <div className="w-12 h-9 rounded-lg bg-canvas flex items-center justify-center text-sm font-bold text-ink/60">{symbol}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-ink">{code}</div>
                </div>
                <Switch
                  checked={current.currency === code}
                  onChange={(on) => { if (on) { set('currency', code); set('currencySymbol', symbol); } }}
                />
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'location' && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <SectionTitle title="Clinic Address & Staff Attendance Geo-Fence" />
              <p className="text-xs text-ink/55 -mt-2">
                Staff members punching In / Out in Attendance must be within the configured radius of these GPS coordinates.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setLocErr('');
                if (typeof navigator === 'undefined' || !navigator.geolocation) {
                  setLocErr('Browser location detection is not supported.');
                  return;
                }
                navigator.geolocation.getCurrentPosition(
                  (pos) => {
                    setLocLat(pos.coords.latitude.toFixed(6));
                    setLocLon(pos.coords.longitude.toFixed(6));
                  },
                  () => setLocErr('Could not detect current GPS location. Allow browser location access or enter coordinates manually.'),
                  { enableHighAccuracy: true, timeout: 10000 },
                );
              }}
            >
              <MapPin className="w-3.5 h-3.5" /> Use Current GPS
            </Button>
          </div>

          {locErr && (
            <div className="text-xs text-coral bg-coral/10 border border-coral/25 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{locErr}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Clinic Address</label>
            <textarea
              rows={2}
              value={locAddress}
              onChange={(e) => setLocAddress(e.target.value)}
              placeholder="Full clinic street address, city, state"
              className="w-full p-3 rounded-xl border border-line text-sm bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                value={locLat}
                onChange={(e) => setLocLat(e.target.value)}
                placeholder="e.g. 21.205200"
                className="w-full h-10 px-3 rounded-xl border border-line text-sm bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                value={locLon}
                onChange={(e) => setLocLon(e.target.value)}
                placeholder="e.g. 72.837400"
                className="w-full h-10 px-3 rounded-xl border border-line text-sm bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Allowed Radius (meters)</label>
              <input
                type="number"
                min={10}
                value={locRadius}
                onChange={(e) => setLocRadius(e.target.value)}
                placeholder="300"
                className="w-full h-10 px-3 rounded-xl border border-line text-sm bg-white font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-line">
            {locSaved && (
              <span className="text-xs text-plum font-medium flex items-center gap-1 mr-auto">
                <Check className="w-4 h-4" /> Clinic location &amp; geo-fence saved
              </span>
            )}
            <Button onClick={saveLocationConfig} disabled={locBusy}>
              <Save className="w-4 h-4" /> {locBusy ? 'Saving...' : 'Save Location & Geo-Fence'}
            </Button>
          </div>
        </Card>
      )}

      {tab === 'booking' && patientSignupEnabled && (
        <div className="space-y-5">
          <Card className="p-5 space-y-4">
            <SectionTitle title="Patient Online Signup Link" />
            <p className="text-xs text-ink/60">
              Share this registration URL with patients or pet parents so they can register and book available slots for your clinic.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Signup URL Slug (e.g. <span className="font-mono text-plum">crelosia-clinic</span>)
                </label>
                <input
                  value={slugDraft}
                  onChange={(e) => setSlugDraft(slugifyClinic(e.target.value))}
                  placeholder={slugifyClinic(hospital?.name || 'clinic')}
                  className="w-full h-10 px-3 rounded-xl border border-line text-sm font-mono bg-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-10 px-3 rounded-xl border border-line bg-canvas text-xs font-mono flex items-center truncate text-ink/80">
                  {signupUrl || signupPath}
                </div>
                <Button size="sm" onClick={copySignupLink}>
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Copied!' : 'Copy Link'}
                </Button>
              </div>
            </div>
            <div className="text-[11px] text-ink/50 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-plum" />
              Public route: <span className="font-mono">{signupPath}</span>
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <SectionTitle title="Online Booking & Available Time Slots" />

            {bookingErr && (
              <div className="text-xs text-coral bg-coral/10 border border-coral/25 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{bookingErr}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-line bg-canvas/50">
              <div>
                <div className="text-sm font-semibold text-ink">Enable Online Appointment Booking</div>
                <div className="text-xs text-ink/55 mt-0.5">
                  When turned on, registered patients can book current and upcoming slots from their Patient Portal.
                </div>
              </div>
              <Switch checked={bookingEnabled} onChange={setBookingEnabled} />
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-ink">
                    Configured Booking Slot Times ({slotTimes.length})
                  </div>
                  <div className="text-[11px] text-ink/55">
                    Only these slot times are shown and bookable by patients online.
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSlotTimes([...DEFAULT_BOOKING_SLOTS])}
                    className="px-2.5 py-1 rounded-lg border border-line text-[11px] font-semibold hover:bg-canvas"
                  >
                    Default (9–12, 4–6)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlotTimes(['09:00', '10:00', '11:00', '12:00', '15:00', '16:00', '17:00', '18:00', '19:00'])}
                    className="px-2.5 py-1 rounded-lg border border-line text-[11px] font-semibold hover:bg-canvas"
                  >
                    Hourly (9 AM–7 PM)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlotTimes([])}
                    className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 text-[11px] font-semibold hover:bg-rose-50"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={newSlotTime}
                  onChange={(e) => setNewSlotTime(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-line text-xs font-mono bg-white"
                />
                <Button
                  size="sm"
                  onClick={() => {
                    if (!newSlotTime) return;
                    setSlotTimes((prev) => Array.from(new Set([...prev, newSlotTime])).sort());
                  }}
                >
                  <Plus className="w-3.5 h-3.5" /> Add Slot
                </Button>
              </div>

              {slotTimes.length === 0 ? (
                <div className="text-xs text-ink/50 py-3">
                  No booking slots added yet. Add time slots above or select a preset.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 pt-1">
                  {slotTimes.map((slot) => (
                    <span
                      key={slot}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-lilac/60 border border-plum/20 text-plum text-xs font-semibold font-mono"
                    >
                      {slot}
                      <button
                        type="button"
                        onClick={() => setSlotTimes((prev) => prev.filter((s) => s !== slot))}
                        className="text-plum/60 hover:text-coral"
                        title={`Remove ${slot}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-line">
              {bookingSaved && (
                <span className="text-xs text-plum font-medium flex items-center gap-1 mr-auto">
                  <Check className="w-4 h-4" /> Online booking &amp; slots saved
                </span>
              )}
              <Button onClick={saveBookingConfig} disabled={bookingBusy}>
                <Save className="w-4 h-4" /> {bookingBusy ? 'Saving...' : 'Save Booking & Slots'}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {tab !== 'booking' && tab !== 'location' && (
        <div className="flex flex-wrap items-center justify-end gap-3 mt-5">
          {dirty && (
            <span className="text-xs text-coral font-medium flex items-center gap-1 mr-auto">
              <AlertCircle className="w-4 h-4" /> You have unsaved changes
            </span>
          )}
          {saved && (
            <span className="text-xs text-plum font-medium flex items-center gap-1">
              <Check className="w-4 h-4" /> Saved — applied across the app
            </span>
          )}
          <Button variant="outline" onClick={restoreDefaults}>Restore defaults</Button>
          <Button onClick={save} disabled={!dirty}><Save className="w-4 h-4" /> Save changes</Button>
        </div>
      )}
    </Shell>
  );
}
