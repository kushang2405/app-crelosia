'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Copy, Check, RotateCcw, MessageSquare, FileText, Sparkles, Building2, Info,
} from 'lucide-react';
import { Select } from './form';

export type HospitalTemplateSource = {
  id: string;
  name: string;
  clinicType: 'veterinary' | 'human';
  whatsappConfig: {
    reminderTemplateName: string;
    vaccineTemplateName: string;
    groomingTemplateName: string;
    prescriptionTemplateName: string;
    reportTemplateName: string;
    certificateTemplateName: string;
    templateLanguage: string;
  };
};

type TemplateKey =
  | 'reminder'
  | 'vaccine'
  | 'grooming'
  | 'prescription'
  | 'report'
  | 'certificate';

type TemplateDef = {
  key: TemplateKey;
  title: string;
  subtitle: string;
  category: 'UTILITY';
  headerType: 'None' | 'Document (PDF)';
  configField: keyof HospitalTemplateSource['whatsappConfig'];
  defaultName: string;
  paramLabels: [string, string, string];
  defaultSamples: (clinicName: string, isHuman: boolean) => [string, string, string];
  defaultBody: (clinicName: string, isHuman: boolean) => string;
  vetOnly?: boolean;
};

const TEMPLATE_DEFINITIONS: TemplateDef[] = [
  {
    key: 'reminder',
    title: '1. Appointment Reminder',
    subtitle: 'Sent automatically 24h before scheduled visits or manually from Appointments',
    category: 'UTILITY',
    headerType: 'None',
    configField: 'reminderTemplateName',
    defaultName: 'appointment_reminder_24h',
    paramLabels: [
      '{{1}} Patient / Pet Parent Name',
      '{{2}} Pet Name / Appointment Type',
      '{{3}} Date & Time Label',
    ],
    defaultSamples: (_clinic, isHuman) =>
      isHuman
        ? ['Aarav Patel', 'General Consultation', 'tomorrow at 10:30 AM']
        : ['Aarav Mehta', 'Bruno', 'tomorrow at 10:30 AM'],
    defaultBody: (clinicName, isHuman) =>
      isHuman
        ? `Hello {{1}}, this is a friendly reminder from ${clinicName} for your {{2}} scheduled {{3}}. Please arrive 10 minutes early or reply to reschedule.`
        : `Hello {{1}}, this is a reminder from ${clinicName} about {{2}}'s upcoming appointment {{3}}. Please arrive 10 minutes early.`,
  },
  {
    key: 'vaccine',
    title: '2. Vaccination / Immunization Due Alert',
    subtitle: 'Sent automatically or manually from the Vaccinations module',
    category: 'UTILITY',
    headerType: 'None',
    configField: 'vaccineTemplateName',
    defaultName: 'vaccine_due_reminder',
    paramLabels: [
      '{{1}} Owner / Patient Name',
      '{{2}} Patient & Vaccine Name',
      '{{3}} Due Date Label',
    ],
    defaultSamples: (_clinic, isHuman) =>
      isHuman
        ? ['Aarav Patel', 'Aarav Patel (Tetanus Booster)', 'due on 2026-12-20']
        : ['Aarav Mehta', 'Bruno (Rabies)', 'due on 2026-12-20'],
    defaultBody: (clinicName) =>
      `Hello {{1}}, your vaccination reminder from ${clinicName}: {{2}} is {{3}}. Please schedule a visit with our clinic team soon.`,
  },
  {
    key: 'grooming',
    title: '3. Grooming Pickup Alert',
    subtitle: 'Sent from Grooming when session is ready for pickup',
    category: 'UTILITY',
    headerType: 'None',
    configField: 'groomingTemplateName',
    defaultName: 'grooming_pickup_ready',
    vetOnly: true,
    paramLabels: [
      '{{1}} Pet Parent Name',
      '{{2}} Pet Name',
      '{{3}} Ready & Clinic Label',
    ],
    defaultSamples: (clinicName) => [
      'Aarav Mehta',
      'Bruno',
      `ready for pickup from ${clinicName}`,
    ],
    defaultBody: () =>
      `Hello {{1}}, great news! {{2}}'s grooming session is complete and {{3}}. Thank you for trusting us with their care.`,
  },
  {
    key: 'prescription',
    title: '4. OPD & E-Prescription PDF',
    subtitle: 'Sent from OPD & Rx with the generated prescription PDF attached in header',
    category: 'UTILITY',
    headerType: 'Document (PDF)',
    configField: 'prescriptionTemplateName',
    defaultName: 'crelosia_prescription',
    paramLabels: [
      '{{1}} Owner / Patient Name',
      '{{2}} Prescription Label / Number',
      '{{3}} Patient / Pet Name',
    ],
    defaultSamples: (_clinic, isHuman) =>
      isHuman
        ? ['Aarav Patel', 'Prescription RX104', 'Aarav Patel']
        : ['Aarav Mehta', 'Prescription RX1', 'Bruno'],
    defaultBody: (clinicName) =>
      `Hello {{1}}, please find attached your {{2}} for {{3}} from ${clinicName}. Follow the dosage and care instructions inside.`,
  },
  {
    key: 'report',
    title: '5. Diagnostic Lab Report PDF',
    subtitle: 'Sent from Diagnostic Reports with the generated report PDF attached in header',
    category: 'UTILITY',
    headerType: 'Document (PDF)',
    configField: 'reportTemplateName',
    defaultName: 'pet_report',
    paramLabels: [
      '{{1}} Owner / Patient Name',
      '{{2}} Report Test Type',
      '{{3}} Patient / Pet Name',
    ],
    defaultSamples: (_clinic, isHuman) =>
      isHuman
        ? ['Aarav Patel', 'CBC Biochemistry', 'Aarav Patel']
        : ['Aarav Mehta', 'BIO Kidney Profile', 'Bruno'],
    defaultBody: (clinicName) =>
      `Hello {{1}}, your {{2}} diagnostic report for {{3}} from ${clinicName} is ready and attached above.`,
  },
  {
    key: 'certificate',
    title: '6. Medical / Clinic Certificate PDF',
    subtitle: 'Sent from Certificates with the signed certificate PDF attached in header',
    category: 'UTILITY',
    headerType: 'Document (PDF)',
    configField: 'certificateTemplateName',
    defaultName: 'pet_certificate',
    paramLabels: [
      '{{1}} Owner / Patient Name',
      '{{2}} Certificate Type',
      '{{3}} Patient / Pet Name',
    ],
    defaultSamples: (_clinic, isHuman) =>
      isHuman
        ? ['Aarav Patel', 'Medical Fitness Certificate', 'Aarav Patel']
        : ['Aarav Mehta', 'Microchip Certificate', 'Bruno'],
    defaultBody: (clinicName) =>
      `Hello {{1}}, your {{2}} for {{3}} issued by ${clinicName} is attached above as a PDF.`,
  },
];

const DRAFT_STORAGE_KEY = 'crelosia-sa-wa-template-drafts';

type DraftMap = Record<
  string,
  {
    name?: string;
    body?: string;
    samples?: [string, string, string];
  }
>;

function applyVariables(body: string, samples: [string, string, string]): string {
  return body
    .replace(/\{\{1\}\}/g, samples[0] || '{{1}}')
    .replace(/\{\{2\}\}/g, samples[1] || '{{2}}')
    .replace(/\{\{3\}\}/g, samples[2] || '{{3}}');
}

export default function SuperAdminWhatsAppTemplates({
  hospitals,
  onToast,
}: {
  hospitals: HospitalTemplateSource[];
  onToast: (msg: string) => void;
}) {
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('');
  const [drafts, setDrafts] = useState<DraftMap>({});
  const [copiedKey, setCopiedKey] = useState<string>('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) setDrafts(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!selectedHospitalId && hospitals.length > 0) {
      setSelectedHospitalId(hospitals[0].id);
    }
  }, [hospitals, selectedHospitalId]);

  const selectedHospital = useMemo(
    () => hospitals.find((h) => h.id === selectedHospitalId) || hospitals[0] || null,
    [hospitals, selectedHospitalId],
  );

  const clinicName = selectedHospital?.name || 'Crelosia Clinic';
  const isHuman = selectedHospital?.clinicType === 'human';
  const language = selectedHospital?.whatsappConfig?.templateLanguage || 'en';

  const persistDrafts = (next: DraftMap) => {
    setDrafts(next);
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const draftIdFor = (tplKey: TemplateKey) =>
    `${selectedHospital?.id || 'default'}:${tplKey}`;

  const getTemplateState = (def: TemplateDef) => {
    const id = draftIdFor(def.key);
    const saved = drafts[id];
    const hospitalConfiguredName = selectedHospital?.whatsappConfig?.[def.configField];
    const name = saved?.name ?? (hospitalConfiguredName || def.defaultName);
    const body = saved?.body ?? def.defaultBody(clinicName, isHuman);
    const samples = saved?.samples ?? def.defaultSamples(clinicName, isHuman);
    return { name, body, samples, hasEdits: Boolean(saved) };
  };

  const updateDraft = (
    tplKey: TemplateKey,
    patch: Partial<{ name: string; body: string; samples: [string, string, string] }>,
  ) => {
    const id = draftIdFor(tplKey);
    const next: DraftMap = {
      ...drafts,
      [id]: { ...(drafts[id] || {}), ...patch },
    };
    persistDrafts(next);
  };

  const resetDraft = (tplKey: TemplateKey) => {
    const id = draftIdFor(tplKey);
    const next = { ...drafts };
    delete next[id];
    persistDrafts(next);
    onToast('Reset template text & parameters to default.');
  };

  const copyText = async (text: string, copyId: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(copyId);
      onToast(`Copied ${label} to clipboard.`);
      setTimeout(() => setCopiedKey((cur) => (cur === copyId ? '' : cur)), 2200);
    } catch {
      onToast('Could not access clipboard. Select and copy manually.');
    }
  };

  const visibleDefs = TEMPLATE_DEFINITIONS.filter((d) => !(isHuman && d.vetOnly));

  return (
    <div className="space-y-6">
      {/* Top Header & Hospital Picker */}
      <div className="bg-surface rounded-2xl border border-line shadow-soft p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="apple-heading text-[17px] font-semibold text-ink">
                Meta WhatsApp Template Builder &amp; Copy Hub
              </h2>
              <p className="text-xs text-ink/55 mt-0.5">
                Pick a clinic to load its template names and parameters, customize wording if needed, and copy straight into Meta Business Manager.
              </p>
            </div>
          </div>

          <div className="w-full sm:w-80">
            <label className="block text-[11px] font-semibold text-ink/60 uppercase tracking-wide mb-1">
              Select Client Hospital
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-plum absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
              <Select
                value={selectedHospital?.id || ''}
                onChange={(e) => setSelectedHospitalId(e.target.value)}
                disabled={hospitals.length === 0}
                placeholder="No hospitals loaded"
                className="[&>button]:pl-9 font-medium"
                options={hospitals.map((h) => ({
                  value: h.id,
                  label: `${h.name} (${h.clinicType === 'human' ? 'Human' : 'Veterinary'})`,
                }))}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line text-xs text-ink/70">
          <Info className="w-4 h-4 text-plum shrink-0" />
          <span>
            Active Clinic: <strong className="text-ink">{clinicName}</strong> · Language:{' '}
            <code className="px-1.5 py-0.5 rounded bg-canvas border border-line font-mono text-[11px]">{language}</code> · Type:{' '}
            <strong className="text-ink">{isHuman ? 'Human Medical' : 'Veterinary'}</strong>. Keep{' '}
            <code className="px-1 py-0.5 rounded bg-lilac text-plum font-mono text-[11px]">{'{{1}}'}</code>,{' '}
            <code className="px-1 py-0.5 rounded bg-lilac text-plum font-mono text-[11px]">{'{{2}}'}</code>,{' '}
            <code className="px-1 py-0.5 rounded bg-lilac text-plum font-mono text-[11px]">{'{{3}}'}</code> in the body so automated parameters map cleanly.
          </span>
        </div>
      </div>

      {/* Template Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {visibleDefs.map((def) => {
          const st = getTemplateState(def);
          const previewText = applyVariables(st.body, st.samples);
          const fullSpec = [
            `Hospital: ${clinicName}`,
            `Category: ${def.category}`,
            `Template Name: ${st.name}`,
            `Language: ${language}`,
            `Header Type: ${def.headerType}`,
            `Body:\n${st.body}`,
            `Sample Parameters:\n- ${def.paramLabels[0]}: ${st.samples[0]}\n- ${def.paramLabels[1]}: ${st.samples[1]}\n- ${def.paramLabels[2]}: ${st.samples[2]}`,
          ].join('\n');

          return (
            <div
              key={def.key}
              className="bg-surface rounded-2xl border border-line shadow-soft p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                {/* Title & Meta badges */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-ink">{def.title}</h3>
                    <p className="text-[11.5px] text-ink/55 mt-0.5">{def.subtitle}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
                    <span className="px-2 py-0.5 rounded-full bg-lilac text-plum">{def.category}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full ${
                        def.headerType === 'Document (PDF)'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-canvas border border-line text-ink/60'
                      }`}
                    >
                      Header: {def.headerType}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-canvas border border-line text-ink/65 font-mono">
                      {language}
                    </span>
                  </div>
                </div>

                {/* Template Name + Copy */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-ink/70 uppercase tracking-wide">
                      Meta Template Name
                    </label>
                    <button
                      type="button"
                      onClick={() => copyText(st.name, `${def.key}-name`, 'template name')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-plum hover:underline"
                    >
                      {copiedKey === `${def.key}-name` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === `${def.key}-name` ? 'Copied Name' : 'Copy Name'}
                    </button>
                  </div>
                  <input
                    value={st.name}
                    onChange={(e) => updateDraft(def.key, { name: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-line bg-white text-xs font-mono text-ink focus:outline-none focus:border-plum"
                  />
                </div>

                {/* Editable Message Body */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-ink/70 uppercase tracking-wide">
                      Message Body (Editable — Paste in Meta Developer)
                    </label>
                    {st.hasEdits && (
                      <button
                        type="button"
                        onClick={() => resetDraft(def.key)}
                        className="inline-flex items-center gap-1 text-[11px] text-ink/55 hover:text-plum"
                      >
                        <RotateCcw className="w-3 h-3" /> Reset
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={st.body}
                    onChange={(e) => updateDraft(def.key, { body: e.target.value })}
                    className="w-full p-3 rounded-xl border border-line bg-white text-xs text-ink leading-relaxed focus:outline-none focus:border-plum"
                  />
                </div>

                {/* Sample Parameters */}
                <div className="rounded-xl bg-canvas/70 border border-line p-3 space-y-2">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wide text-ink/55 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-plum" /> Meta Review Sample Parameters
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[0, 1, 2].map((idx) => (
                      <div key={idx}>
                        <label className="block text-[10px] font-medium text-ink/60 mb-1 truncate" title={def.paramLabels[idx]}>
                          {def.paramLabels[idx]}
                        </label>
                        <input
                          value={st.samples[idx]}
                          onChange={(e) => {
                            const nextSamples: [string, string, string] = [...st.samples] as [string, string, string];
                            nextSamples[idx] = e.target.value;
                            updateDraft(def.key, { samples: nextSamples });
                          }}
                          className="w-full h-8 px-2.5 rounded-lg border border-line bg-white text-[11.5px] text-ink focus:outline-none focus:border-plum"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live WhatsApp Preview */}
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-3 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                    WhatsApp Message Preview ({clinicName})
                  </div>
                  {def.headerType === 'Document (PDF)' && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-medium text-emerald-900">
                      <FileText className="w-3.5 h-3.5 text-emerald-700" />
                      {st.samples[2]}-{def.key}.pdf
                    </div>
                  )}
                  <p className="text-xs text-ink/85 leading-relaxed whitespace-pre-wrap">{previewText}</p>
                </div>
              </div>

              {/* Copy Actions */}
              <div className="pt-3 border-t border-line flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(st.body, `${def.key}-body`, 'message body')}
                  className="hv-lift flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-plum text-white text-xs font-semibold hover:bg-grape"
                >
                  {copiedKey === `${def.key}-body` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === `${def.key}-body` ? 'Copied Body!' : 'Copy Message Body'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(st.samples.join(' | '), `${def.key}-samples`, 'sample parameters')}
                  className="hv-lift inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border border-line bg-white hover:bg-canvas text-xs font-semibold text-ink/80"
                >
                  {copiedKey === `${def.key}-samples` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Samples
                </button>
                <button
                  type="button"
                  onClick={() => copyText(fullSpec, `${def.key}-full`, 'full Meta template details')}
                  className="hv-lift inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border border-plum/25 bg-lilac/50 hover:bg-lilac text-xs font-semibold text-plum"
                >
                  {copiedKey === `${def.key}-full` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Full Spec
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
