'use client';

import { useEffect, useMemo, useState } from 'react';
import { PawPrint, UserRound, Plus, Phone, Cake, Scale, Edit2, Trash2, X, Cpu, Crown, Award, CreditCard, Droplets, Ruler, ShieldAlert, FileDown, FileText } from 'lucide-react';
import Shell from '../components/Shell';
import { Card, Badge, Button, EmptyState, Modal, Field, Input, SearchInput, NumberInput, Textarea, Select, DateInput, SegmentedControl } from '../components/ui';
import { PetProfileDrawer } from '../components/pet-profile';
import { useDB, Owner, Pet, newId, today } from '../lib/store';
import { useHospital } from '../lib/hospital';
import { useSettings, formatMoney } from '../lib/settings';
import { confirmDelete } from '../lib/helpers';
import { downloadPatientHistoryPdf, getPatientHistoryStats } from '../lib/patient-history-pdf';

const speciesOptions = ['Dog', 'Cat', 'Rabbit', 'Bird', 'Reptile', 'Other'];
const bloodGroupOptions = ['Unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const maritalOptions = ['Single', 'Married', 'Divorced', 'Widowed', 'Prefer not to say'];

const defaultForm = {
  ownerName: '', phone: '', email: '', portalPassword: '',
  petName: '', species: 'Dog', breed: '', gender: 'Male', color: '',
  birthDate: '', weight: '', height: '', bloodGroup: 'Unknown',
  sterilized: false, allergies: '', conditions: '', dietType: 'Standard',
  microchipNumber: '', rfidNumber: '', qrCodeId: '',
  insuranceProvider: '', insurancePolicyNumber: '', insuranceExpiry: '',
  patientUid: '', abhaId: '', maritalStatus: 'Single', occupation: '',
  referringDoctor: '', emergencyContactName: '', emergencyContactPhone: '',
  emergencyContactRelation: '', chronicDiseases: '',
  notes: '',
};

export default function PatientsPage() {
  const { db, create, update, remove } = useDB();
  const { hospital, isHuman } = useHospital();
  const patientSignupOpen = hospital?.features?.patientSignup !== false;
  const { settings } = useSettings();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'pets' | 'owners' | 'files'>('pets');
  const [detailPet, setDetailPet] = useState<Pet | null>(null);
  const [editPet, setEditPet] = useState<Pet | null>(null);
  const [editOwnerObj, setEditOwnerObj] = useState<Owner | null>(null);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [ownerForm, setOwnerForm] = useState({ name: '', phone: '', email: '', address: '', occupation: '', notes: '' });
  const [selectedOwnerId, setSelectedOwnerId] = useState<string>('');
  const [form, setForm] = useState(defaultForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [ownerErrors, setOwnerErrors] = useState<Record<string, string>>({});
  const [patientSaveError, setPatientSaveError] = useState('');
  const [ownerSaveError, setOwnerSaveError] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) setQuery(q);
  }, []);

  const sortedOwners = useMemo(() => {
    if (!db?.owners) return [];
    return [...db.owners].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [db?.owners]);

  const set = (k: string, v: string | boolean) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (formErrors[k]) setFormErrors((prev) => ({ ...prev, [k]: '' }));
  };

  const filteredPets = useMemo(() => {
    if (!db) return [];
    const q = query.toLowerCase();
    return db.pets.filter((p) => {
      const o = db.owners.find((x) => x.id === p.ownerId);
      return (
        p.name.toLowerCase().includes(q) ||
        p.breed.toLowerCase().includes(q) ||
        p.species.toLowerCase().includes(q) ||
        (o?.name.toLowerCase().includes(q) ?? false) ||
        (p.microchipNumber?.toLowerCase().includes(q) ?? false) ||
        (p.qrCodeId?.toLowerCase().includes(q) ?? false) ||
        (p.patientUid?.toLowerCase().includes(q) ?? false) ||
        (p.abhaId?.toLowerCase().includes(q) ?? false) ||
        (o?.phone?.includes(q) ?? false)
      );
    });
  }, [db, query]);

  const filteredOwners = useMemo(() => {
    if (!db) return [];
    const q = query.toLowerCase();
    return db.owners.filter((o) => o.name.toLowerCase().includes(q) || o.phone.includes(q));
  }, [db, query]);

  const ownerOf = (id: string) => db?.owners.find((o) => o.id === id);
  const petsOf = (oid: string) => db?.pets.filter((p) => p.ownerId === oid) ?? [];
  const apptsOf = (pid: string) => db?.appointments.filter((a) => a.petId === pid) ?? [];
  const invoicesOf = (pid: string) => db?.invoices.filter((i) => i.petId === pid) ?? [];

  const age = (birth: string) => {
    if (!birth) return '—';
    const months = Math.floor((Date.now() - new Date(birth).getTime()) / (1000 * 60 * 60 * 24 * 30));
    if (months < 1) return '<1mo';
    if (months < 12) return `${months}mo`;
    return `${Math.floor(months / 12)}y ${months % 12}mo`;
  };

  const openNew = () => {
    setEditPet(null);
    setEditOwnerObj(null);
    setSelectedOwnerId('');
    setFormErrors({});
    setPatientSaveError('');
    setForm({
      ...defaultForm,
      species: isHuman ? 'Human' : 'Dog',
      patientUid: isHuman ? `UHID-${String((db?.pets.length ?? 0) + 1).padStart(5, '0')}` : '',
    });
    setOpen(true);
  };

  const openEditOwner = (o: Owner) => {
    setEditOwnerObj(o);
    setOwnerErrors({});
    setOwnerSaveError('');
    setOwnerForm({
      name: o.name,
      phone: o.phone,
      email: o.email ?? '',
      address: o.address ?? '',
      occupation: o.occupation ?? '',
      notes: o.notes ?? '',
    });
    setOwnerOpen(true);
  };

  const saveOwner = async () => {
    if (!editOwnerObj) return;
    const errs: Record<string, string> = {};
    if (!ownerForm.name?.trim()) errs.name = 'Please enter owner name';
    if (!ownerForm.phone?.trim()) errs.phone = 'Please enter phone number';
    if (Object.keys(errs).length > 0) {
      setOwnerErrors(errs);
      return;
    }
    setOwnerSaveError('');
    try {
      await update('owners', editOwnerObj.id, {
        name: ownerForm.name,
        phone: ownerForm.phone,
        ...(patientSignupOpen ? { email: ownerForm.email.trim().toLowerCase() } : {}),
        address: ownerForm.address,
        occupation: ownerForm.occupation,
        notes: ownerForm.notes,
      });
      setOwnerOpen(false);
      setEditOwnerObj(null);
      setOwnerErrors({});
    } catch (err) {
      setOwnerSaveError((err as Error).message || 'Could not update owner.');
    }
  };

  const openEdit = (p: Pet) => {
    const o = ownerOf(p.ownerId);
    setEditPet(p);
    setSelectedOwnerId(p.ownerId || '');
    setEditOwnerObj(o ?? null);
    setFormErrors({});
    setPatientSaveError('');
    setForm({
      ownerName: o?.name ?? '', phone: o?.phone ?? '', email: o?.email ?? '', portalPassword: '',
      petName: p.name, species: p.species, breed: p.breed, gender: p.gender,
      color: p.color ?? '', birthDate: p.birthDate, weight: String(p.weightKg),
      height: p.heightCm ? String(p.heightCm) : '', bloodGroup: p.bloodGroup ?? 'Unknown',
      sterilized: p.sterilized, allergies: p.allergies, conditions: p.conditions,
      dietType: p.dietType ?? 'Standard', microchipNumber: p.microchipNumber ?? '',
      rfidNumber: p.rfidNumber ?? '', qrCodeId: p.qrCodeId ?? '',
      insuranceProvider: p.insuranceProvider ?? '', insurancePolicyNumber: p.insurancePolicyNumber ?? '',
      insuranceExpiry: p.insuranceExpiry ?? '',
      patientUid: p.patientUid ?? '',
      abhaId: p.abhaId ?? '',
      maritalStatus: p.maritalStatus ?? 'Single',
      occupation: p.occupation ?? '',
      referringDoctor: p.referringDoctor ?? '',
      emergencyContactName: p.emergencyContactName ?? '',
      emergencyContactPhone: p.emergencyContactPhone ?? '',
      emergencyContactRelation: p.emergencyContactRelation ?? '',
      chronicDiseases: p.chronicDiseases ?? '',
      notes: p.notes ?? '',
    });
    setOpen(true);
  };

  const savePatient = async () => {
    const errs: Record<string, string> = {};
    if (isHuman) {
      if (!form.petName?.trim()) errs.petName = 'Please enter patient full name';
      if (!selectedOwnerId && !form.phone?.trim()) errs.phone = 'Please enter contact phone number';
    } else {
      if (!selectedOwnerId) {
        if (!form.ownerName?.trim()) errs.ownerName = 'Please enter owner name';
        if (!form.phone?.trim()) errs.phone = 'Please enter phone number';
      }
      if (!form.petName?.trim()) errs.petName = 'Please enter pet name';
      if (!form.species?.trim()) errs.species = 'Please select species';
    }

    if (patientSignupOpen && form.portalPassword.trim()) {
      if (!form.email.trim()) errs.email = 'Enter an email address when setting a portal password';
      if (form.portalPassword.trim().length < 6) errs.portalPassword = 'Password must be at least 6 characters';
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }
    setPatientSaveError('');

    const petData: Partial<Pet> = {
      name: form.petName, species: isHuman ? 'Human' : form.species, breed: isHuman ? '' : form.breed,
      gender: form.gender as Pet['gender'], color: form.color,
      birthDate: form.birthDate, weightKg: parseFloat(form.weight) || 0,
      heightCm: parseFloat(form.height) || 0, bloodGroup: form.bloodGroup,
      sterilized: isHuman ? false : form.sterilized, allergies: form.allergies, conditions: form.conditions,
      dietType: form.dietType, microchipNumber: form.microchipNumber,
      rfidNumber: form.rfidNumber, qrCodeId: form.qrCodeId,
      insuranceProvider: form.insuranceProvider, insurancePolicyNumber: form.insurancePolicyNumber,
      insuranceExpiry: form.insuranceExpiry,
      patientUid: form.patientUid,
      abhaId: form.abhaId,
      maritalStatus: form.maritalStatus,
      occupation: form.occupation,
      referringDoctor: form.referringDoctor,
      emergencyContactName: form.emergencyContactName,
      emergencyContactPhone: form.emergencyContactPhone,
      emergencyContactRelation: form.emergencyContactRelation,
      chronicDiseases: form.chronicDiseases,
      notes: form.notes,
    };

    const resolvedOwnerName = isHuman ? (form.ownerName.trim() || form.petName.trim()) : form.ownerName;
    const resolvedEmail = patientSignupOpen ? form.email.trim().toLowerCase() : '';
    const resolvedPassword = patientSignupOpen && !editPet ? form.portalPassword.trim() : '';

    try {
      let finalOwnerId = selectedOwnerId;
      if (!finalOwnerId) {
        let owner = db?.owners.find(
          (o) =>
            (resolvedEmail && o.email && o.email.toLowerCase() === resolvedEmail) ||
            (o.name.toLowerCase() === resolvedOwnerName.toLowerCase() && o.phone === form.phone),
        );
        if (!owner) {
          const newOwnerObj: Owner = {
            id: newId('own'),
            customerId: `CUST-${String((db?.owners.length ?? 0) + 1).padStart(4, '0')}`,
            name: resolvedOwnerName,
            phone: form.phone,
            email: resolvedEmail,
            ...(resolvedPassword ? { password: resolvedPassword, portalEnabled: true } : {}),
            address: '',
            dateOfBirth: isHuman ? form.birthDate : '',
            occupation: isHuman ? form.occupation : '',
            emergencyContacts: [],
            familyMembers: [],
            membershipPlan: 'None',
            membershipSince: today(),
            loyaltyPoints: 0,
            creditBalance: 0,
            communicationLog: [],
            notifications: [],
            feedback: [],
            createdAt: today(),
          };
          owner = await create('owners', newOwnerObj);
        }
        finalOwnerId = owner.id;
      }

      if (editPet) {
        await update('pets', editPet.id, { ...petData, ownerId: finalOwnerId });
        if (editOwnerObj && editOwnerObj.id === finalOwnerId) {
          const ownerPatch: Partial<Owner> = {};
          if (resolvedOwnerName !== editOwnerObj.name) ownerPatch.name = resolvedOwnerName;
          if (form.phone !== editOwnerObj.phone) ownerPatch.phone = form.phone;
          if (patientSignupOpen && resolvedEmail !== (editOwnerObj.email || '').toLowerCase()) {
            ownerPatch.email = resolvedEmail;
          }
          if (Object.keys(ownerPatch).length > 0) {
            await update('owners', editOwnerObj.id, ownerPatch);
          }
        }
      } else {
        const pet: Pet = {
          id: newId('pet'),
          ownerId: finalOwnerId,
          ...petData as any,
          weightHistory: [],
          photos: [],
          documents: [],
          createdAt: today(),
        };
        await create('pets', pet);
      }
      setOpen(false);
      setEditPet(null);
      setEditOwnerObj(null);
      setSelectedOwnerId('');
      setFormErrors({});
    } catch (err) {
      setPatientSaveError((err as Error).message || 'Could not save patient record.');
    }
  };

  const deletePet = async (id: string): Promise<boolean> => {
    const p = db?.pets.find((x) => x.id === id);
    const name = p ? `patient "${p.name}"` : 'this patient';
    if (!await confirmDelete(name, 'All medical records and history for this pet will be affected.')) return false;
    remove('pets', id);
    return true;
  };

  const updatePet = (patch: Partial<Pet>) => {
    if (!detailPet) return;
    update('pets', detailPet.id, patch);
    setDetailPet((prev) => prev ? { ...prev, ...patch } : prev);
  };

  const invoicesOfOwner = (oid: string) => db?.invoices.filter((i) => i.ownerId === oid) ?? [];

  if (!db) return <Shell module="patients" title="Patients"><div className="text-sm text-ink/50">Loading…</div></Shell>;

  return (
    <Shell module="patients" title="Patients" subtitle={isHuman ? 'Human patient health records, demographics, and contacts' : 'Digital pet profiles and their owners'}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
        <SearchInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isHuman ? 'Search by patient name, phone, UHID, ABHA ID…' : 'Search by pet name, breed, owner, microchip, QR…'}
          className="flex-1"
        />
        <SegmentedControl
          value={tab}
          onChange={(v) => setTab(v as 'pets' | 'owners' | 'files')}
          options={[
            { value: 'pets', label: isHuman ? 'Patients' : 'Pets' },
            { value: 'owners', label: isHuman ? 'Contacts' : 'Owners' },
            { value: 'files', label: 'History Files' },
          ]}
        />
        <Button onClick={openNew}>
          <Plus className="w-4 h-4" /> Add patient
        </Button>
      </div>


      {tab === 'pets' ? (
        filteredPets.length === 0 ? (
          <Card><EmptyState icon={isHuman ? UserRound : PawPrint} title="No patients found" hint="Try a different search or register a new patient." /></Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPets.map((p) => {
              const o = ownerOf(p.ownerId);
              return (
                <Card key={p.id} className="p-4 group">
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => setDetailPet(p)}
                      className="w-11 h-11 rounded-xl bg-lilac text-plum flex items-center justify-center text-sm font-semibold shrink-0 hover:ring-2 hover:ring-plum/30 transition-all"
                    >
                      {p.name.slice(0, 2).toUpperCase()}
                    </button>
                    <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setDetailPet(p)}>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-ink truncate">{p.name}</span>
                        <span className="text-[10px] text-ink/40 font-mono">
                          {isHuman && p.patientUid ? p.patientUid : `#${p.id.slice(-4)}`}
                        </span>
                      </div>
                      <div className="text-[11px] text-ink/50">
                        {isHuman
                          ? `${p.gender}${p.bloodGroup && p.bloodGroup !== 'Unknown' ? ` · ${p.bloodGroup}` : ''}`
                          : `${p.species} · ${p.breed || 'Mixed'} · ${p.gender}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 transition-opacity">
                      <button onClick={() => openEdit(p)} className="w-7 h-7 rounded-lg hover:bg-canvas text-ink/40 hover:text-ink flex items-center justify-center transition-colors">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => deletePet(p.id)} className="w-7 h-7 rounded-lg hover:bg-coral/10 text-ink/40 hover:text-coral flex items-center justify-center transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2 mt-3 text-center">
                    <div className="rounded-lg bg-canvas py-1.5">
                      <Cake className="w-3 h-3 text-ink/40 mx-auto" />
                      <div className="text-[11px] font-medium text-ink mt-0.5">{age(p.birthDate)}</div>
                    </div>
                    <div className="rounded-lg bg-canvas py-1.5">
                      <Scale className="w-3 h-3 text-ink/40 mx-auto" />
                      <div className="text-[11px] font-medium text-ink mt-0.5">{p.weightKg}kg</div>
                    </div>
                    {isHuman ? (
                      <>
                        <div className="rounded-lg bg-canvas py-1.5">
                          <Ruler className="w-3 h-3 text-ink/40 mx-auto" />
                          <div className="text-[11px] font-medium text-ink mt-0.5">{p.heightCm ? `${p.heightCm}cm` : '—'}</div>
                        </div>
                        <div className="rounded-lg bg-canvas py-1.5">
                          <Droplets className="w-3 h-3 text-rose-500 mx-auto" />
                          <div className="text-[11px] font-medium text-ink mt-0.5">{p.bloodGroup || '—'}</div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="rounded-lg bg-canvas py-1.5">
                          <PawPrint className="w-3 h-3 text-ink/40 mx-auto" />
                          <div className="text-[11px] font-medium text-ink mt-0.5">{p.sterilized ? 'Neut.' : 'Intact'}</div>
                        </div>
                        <div className="rounded-lg bg-canvas py-1.5">
                          <Cpu className="w-3 h-3 text-ink/40 mx-auto" />
                          <div className="text-[11px] font-medium text-ink mt-0.5">{p.microchipNumber ? 'Chip' : '—'}</div>
                        </div>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    {isHuman && p.abhaId && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">ABHA: {p.abhaId}</span>
                    )}
                    {!isHuman && p.microchipNumber && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-sky-50 text-sky-700 font-medium">Chip: {p.microchipNumber}</span>
                    )}
                    {p.qrCodeId && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-lilac text-plum font-medium">QR: {p.qrCodeId}</span>
                    )}
                    {!isHuman && p.rfidNumber && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">RFID: {p.rfidNumber}</span>
                    )}
                  </div>
                  {o && (
                    <div className="mt-3 pt-3 border-t border-line text-[11px] text-ink/60 space-y-1">
                      <div className="flex items-center gap-1.5"><Phone className="w-3 h-3" /> {o.phone}</div>
                    </div>
                  )}
                  {(p.allergies && p.allergies !== 'None known') && (
                    <div className="mt-2 text-[11px] text-coral font-medium">Allergies: {p.allergies}</div>
                  )}
                  {isHuman && p.chronicDiseases && (
                    <div className="mt-1 text-[11px] text-amber-700 font-medium flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" /> {p.chronicDiseases}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : tab === 'owners' ? (
        filteredOwners.length === 0 ? (
          <Card><EmptyState icon={PawPrint} title="No owners found" /></Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredOwners.map((o) => {
              const oPets = petsOf(o.id);
              const oInvoices = invoicesOfOwner(o.id);
              const totalPaid = oInvoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + i.items.reduce((ss, it) => ss + it.qty * it.unitPrice, 0), 0);
              return (
                <Card key={o.id} className="p-4 group">
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-lilac text-plum flex items-center justify-center text-sm font-semibold shrink-0">
                          {o.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-ink flex items-center gap-1.5">
                            {o.name}
                            {o.membershipPlan === 'VIP' && <Crown className="w-3 h-3 text-amber-600" />}
                            {o.membershipPlan === 'Premium' && <Award className="w-3 h-3 text-plum" />}
                          </div>
                          <div className="text-[11px] text-ink/50 mt-0.5">{o.customerId || o.id.slice(-6)} · {oPets.length} pet{oPets.length !== 1 ? 's' : ''}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-medium ${o.membershipPlan === 'VIP' ? 'bg-amber-100 text-amber-700' : o.membershipPlan === 'Premium' ? 'bg-lilac text-plum' : o.membershipPlan === 'Basic' ? 'bg-sky-100 text-sky-700' : 'bg-ink/10 text-ink/50'}`}>{o.membershipPlan}</span>
                        <button onClick={() => openEditOwner(o)} className="w-7 h-7 rounded-lg hover:bg-canvas text-ink/40 hover:text-ink flex items-center justify-center transition-colors" title="Edit owner">
                          <Edit2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                      <div className="rounded-lg bg-canvas py-1.5">
                        <PawPrint className="w-3 h-3 text-ink/40 mx-auto" />
                        <div className="text-[11px] font-medium text-ink mt-0.5">{oPets.length}</div>
                      </div>
                      <div className="rounded-lg bg-canvas py-1.5">
                        <Award className="w-3 h-3 text-ink/40 mx-auto" />
                        <div className="text-[11px] font-medium text-ink mt-0.5">{o.loyaltyPoints}pts</div>
                      </div>
                      <div className="rounded-lg bg-canvas py-1.5">
                        <CreditCard className="w-3 h-3 text-ink/40 mx-auto" />
                        <div className="text-[11px] font-medium text-ink mt-0.5">{settings.currencySymbol}{o.creditBalance.toFixed(0)}</div>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-line text-[11px] text-ink/60 space-y-1">
                      <div className="flex items-center gap-1.5"><Phone className="w-3 h-3" /> {o.phone}</div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {oPets.map((p) => (
                      <button
                        key={p.id}
                        onClick={(e) => { e.stopPropagation(); setDetailPet(p); }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-lilac text-plum text-[11px] font-medium hover:ring-2 hover:ring-plum/30 transition-all"
                      >
                        <PawPrint className="w-3 h-3" /> {p.name}
                      </button>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <Card className="p-4 bg-lilac/25 border-plum/20">
            <div className="flex items-start gap-3">
              <FileText className="w-5 h-5 text-plum shrink-0 mt-0.5" />
              <div className="text-xs text-ink/70">
                <div className="font-semibold text-ink">
                  {isHuman ? 'Patient-Wise Full History PDF Archive' : 'Pet-Wise Full Medical File Export (All-in-One PDF)'}
                </div>
                <p className="mt-0.5">
                  Download a complete, single-file PDF per {isHuman ? 'patient' : 'pet'} containing demographics, allergy alerts, all visits, prescribed medicines, vaccinations, lab reports, surgeries{!isHuman ? ', grooming, boarding' : ''}, certificates, and billing history.
                </p>
              </div>
            </div>
          </Card>

          {filteredPets.length === 0 ? (
            <Card><EmptyState icon={FileText} title="No matching records" hint="Try clearing or changing your search query." /></Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-canvas/60 text-ink/60 uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-4">{isHuman ? 'Patient' : 'Pet / Owner'}</th>
                      <th className="py-3 px-3 text-center">Visits</th>
                      <th className="py-3 px-3 text-center">Rx (Meds)</th>
                      <th className="py-3 px-3 text-center">Vaccines</th>
                      <th className="py-3 px-3 text-center">Labs &amp; Reports</th>
                      <th className="py-3 px-3 text-center">Surgeries</th>
                      {!isHuman && <th className="py-3 px-3 text-center">Groom / Board</th>}
                      <th className="py-3 px-3 text-right">Billed</th>
                      <th className="py-3 px-4 text-right">Full File</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredPets.map((p) => {
                      const o = ownerOf(p.ownerId);
                      const st = getPatientHistoryStats(db, p.id);
                      return (
                        <tr key={p.id} className="hover:bg-canvas/40">
                          <td className="py-3 px-4">
                            <button onClick={() => setDetailPet(p)} className="text-left hover:text-plum">
                              <div className="font-semibold text-ink">{p.name}</div>
                              <div className="text-[11px] text-ink/50">
                                {isHuman
                                  ? `${p.patientUid || '—'}${o?.phone ? ` · ${o.phone}` : ''}`
                                  : `${p.species}${p.breed ? ` (${p.breed})` : ''} · ${o?.name || '—'}`}
                              </div>
                            </button>
                          </td>
                          <td className="py-3 px-3 text-center font-medium">{st.visits}</td>
                          <td className="py-3 px-3 text-center font-medium">{st.prescriptions} ({st.medicines})</td>
                          <td className="py-3 px-3 text-center font-medium">{st.vaccinations}</td>
                          <td className="py-3 px-3 text-center font-medium">{st.labsAndReports}</td>
                          <td className="py-3 px-3 text-center font-medium">{st.surgeries}</td>
                          {!isHuman && <td className="py-3 px-3 text-center font-medium">{st.groomingAndBoarding}</td>}
                          <td className="py-3 px-3 text-right font-semibold text-ink">{formatMoney(st.totalBilled, settings)}</td>
                          <td className="py-3 px-4 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => downloadPatientHistoryPdf({ pet: p, owner: o, db, hospital, settings })}
                            >
                              <FileDown className="w-3.5 h-3.5 text-plum" />
                              Download PDF
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Add / Edit modal */}
      <Modal open={open} onClose={() => { setOpen(false); setEditPet(null); setSelectedOwnerId(''); setFormErrors({}); setPatientSaveError(''); }} title={editPet ? 'Edit patient' : 'Register a new patient'} wide>
        {patientSaveError && (
          <div className="mb-3 rounded-xl border border-coral/25 bg-coral/10 px-3.5 py-2.5 text-xs font-medium text-coral">
            {patientSaveError}
          </div>
        )}
        {isHuman ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Patient Full Name" required error={formErrors.petName}>
                <Input value={form.petName} onChange={(e) => set('petName', e.target.value)} placeholder="Aarav Patel" />
              </Field>
              <Field label="Contact Phone" required error={formErrors.phone}>
                <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 98765 43210" />
              </Field>
              {patientSignupOpen && (
                <>
                  <Field label="Portal Email" error={formErrors.email}>
                    <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="patient@example.com" />
                  </Field>
                  {!editPet && (
                    <Field label="New Portal Password" error={formErrors.portalPassword} hint="Creation only · min 6 chars">
                      <Input type="password" value={form.portalPassword} onChange={(e) => set('portalPassword', e.target.value)} placeholder="Set portal password" />
                    </Field>
                  )}
                </>
              )}
              <Field label="UHID / Patient ID">
                <Input value={form.patientUid} onChange={(e) => set('patientUid', e.target.value)} placeholder="UHID-00001" />
              </Field>
              <Field label="ABHA Health ID">
                <Input value={form.abhaId} onChange={(e) => set('abhaId', e.target.value)} placeholder="XX-XXXX-XXXX-XXXX" />
              </Field>
              <Field label="Gender">
                <Select value={form.gender} onChange={(e) => set('gender', e.target.value)}>
                  <option>Male</option><option>Female</option><option>Other</option><option>Unknown</option>
                </Select>
              </Field>
              <Field label="Date of Birth"><DateInput value={form.birthDate} onChange={(e) => set('birthDate', e.target.value)} allowPast /></Field>
              <Field label="Blood Group">
                <Select value={form.bloodGroup} onChange={(e) => set('bloodGroup', e.target.value)}>
                  {bloodGroupOptions.map((bg) => <option key={bg}>{bg}</option>)}
                </Select>
              </Field>
              <Field label="Marital Status">
                <Select value={form.maritalStatus} onChange={(e) => set('maritalStatus', e.target.value)}>
                  {maritalOptions.map((m) => <option key={m}>{m}</option>)}
                </Select>
              </Field>
              <Field label="Weight (kg)"><NumberInput step={0.1} min={0} value={form.weight} onChange={(e) => set('weight', e.target.value)} placeholder="68.5" /></Field>
              <Field label="Height (cm)"><NumberInput step={1} min={0} value={form.height} onChange={(e) => set('height', e.target.value)} placeholder="172" /></Field>
              <Field label="Referring Doctor"><Input value={form.referringDoctor} onChange={(e) => set('referringDoctor', e.target.value)} placeholder="Dr. Mehta" /></Field>
              <Field label="Allergies"><Input value={form.allergies} onChange={(e) => set('allergies', e.target.value)} placeholder="Penicillin, Peanuts, None known" /></Field>
              <Field label="Chronic Diseases"><Input value={form.chronicDiseases} onChange={(e) => set('chronicDiseases', e.target.value)} placeholder="Hypertension, Type 2 Diabetes" /></Field>
            </div>
            <div className="border-t border-line pt-3">
              <div className="text-[11px] font-semibold text-ink/50 uppercase tracking-wide mb-2">Emergency Contact</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Contact Name"><Input value={form.emergencyContactName} onChange={(e) => set('emergencyContactName', e.target.value)} placeholder="Priya Patel" /></Field>
                <Field label="Relationship"><Input value={form.emergencyContactRelation} onChange={(e) => set('emergencyContactRelation', e.target.value)} placeholder="Spouse / Parent" /></Field>
                <Field label="Emergency Phone"><Input value={form.emergencyContactPhone} onChange={(e) => set('emergencyContactPhone', e.target.value)} placeholder="+91 98765 00000" /></Field>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => { setOpen(false); setEditPet(null); setSelectedOwnerId(''); setFormErrors({}); }}>Cancel</Button>
              <Button onClick={savePatient}>{editPet ? 'Save changes' : 'Save patient'}</Button>
            </div>
          </div>
        ) : (
        <div className="space-y-4">
          <div>
            <div className="text-[11px] font-semibold text-ink/50 uppercase tracking-wide mb-2">Owner Details</div>
            <div className="space-y-3">
              <Field label="Select Existing Owner">
                <Select
                  value={selectedOwnerId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedOwnerId(val);
                    if (val) {
                      const found = db?.owners.find((o) => o.id === val);
                      if (found) {
                        set('ownerName', found.name);
                        set('phone', found.phone);
                      }
                    } else {
                      set('ownerName', '');
                      set('phone', '');
                    }
                  }}
                >
                  <option value="">Select Existing Owner</option>
                  {sortedOwners.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} {o.phone ? `(${o.phone})` : ''}
                    </option>
                  ))}
                </Select>
              </Field>

              {selectedOwnerId ? (
                <div className="p-3 rounded-xl bg-canvas border border-line flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-ink flex items-center gap-1.5">
                      {form.ownerName || db?.owners.find((o) => o.id === selectedOwnerId)?.name}
                      <span className="text-[10px] text-plum font-medium bg-lilac px-2 py-0.5 rounded-full">Existing Owner</span>
                    </div>
                    <div className="text-[11px] text-ink/60 mt-0.5">
                      Phone: {form.phone || db?.owners.find((o) => o.id === selectedOwnerId)?.phone || 'N/A'}
                      {patientSignupOpen && (form.email || db?.owners.find((o) => o.id === selectedOwnerId)?.email)
                        ? ` · ${form.email || db?.owners.find((o) => o.id === selectedOwnerId)?.email}`
                        : ''}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setSelectedOwnerId('');
                      set('ownerName', '');
                      set('phone', '');
                      set('email', '');
                      set('portalPassword', '');
                    }}
                    className="text-xs text-plum hover:text-plum/80"
                  >
                    Clear / New Owner
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Full name" required error={formErrors.ownerName}>
                    <Input value={form.ownerName} onChange={(e) => set('ownerName', e.target.value)} placeholder="Jane Doe" />
                  </Field>
                  <Field label="Phone" required error={formErrors.phone}>
                    <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+1 415 555 0100" />
                  </Field>
                  {patientSignupOpen && (
                    <>
                      <Field label="Portal Email" error={formErrors.email}>
                        <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="owner@example.com" />
                      </Field>
                      <Field label="New Portal Password" error={formErrors.portalPassword} hint="Creation only · min 6 chars">
                        <Input type="password" value={form.portalPassword} onChange={(e) => set('portalPassword', e.target.value)} placeholder="Set portal password" />
                      </Field>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="border-t border-line pt-4">
            <div className="text-[11px] font-semibold text-ink/50 uppercase tracking-wide mb-2">Pet — Basic Info</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Pet name" required error={formErrors.petName}>
                <Input value={form.petName} onChange={(e) => set('petName', e.target.value)} placeholder="Biscuit" />
              </Field>
              <Field label="Species" required error={formErrors.species}>
                <Select value={form.species} onChange={(e) => set('species', e.target.value)}>
                  {speciesOptions.map((s) => <option key={s}>{s}</option>)}
                </Select>
              </Field>
              <Field label="Breed"><Input value={form.breed} onChange={(e) => set('breed', e.target.value)} placeholder="Golden Retriever" /></Field>
              <Field label="Gender">
                <Select value={form.gender} onChange={(e) => set('gender', e.target.value)}>
                  <option>Male</option><option>Female</option><option>Unknown</option>
                </Select>
              </Field>
              <Field label="Color"><Input value={form.color} onChange={(e) => set('color', e.target.value)} placeholder="Golden" /></Field>
              <Field label="Birth date"><DateInput value={form.birthDate} onChange={(e) => set('birthDate', e.target.value)} allowPast /></Field>
              <Field label="Weight (kg)"><NumberInput step={0.1} min={0} value={form.weight} onChange={(e) => set('weight', e.target.value)} placeholder="31.5" /></Field>
              <Field label="Microchip Number"><Input value={form.microchipNumber} onChange={(e) => set('microchipNumber', e.target.value)} placeholder="981020008451240" /></Field>
              <Field label="Allergies" className="sm:col-span-2">
                <Input value={form.allergies} onChange={(e) => set('allergies', e.target.value)} placeholder="e.g. Sulfonamides, Chicken protein, None known" />
              </Field>
              <Field label="Medical Conditions" className="sm:col-span-2">
                <Input value={form.conditions} onChange={(e) => set('conditions', e.target.value)} placeholder="e.g. Atopic dermatitis, Arthritis" />
              </Field>
              <Field label="Clinical Notes" className="sm:col-span-2">
                <Textarea rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Behavioral notes, dietary preferences, special handling..." />
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => { setOpen(false); setEditPet(null); setSelectedOwnerId(''); setFormErrors({}); }}>Cancel</Button>
            <Button onClick={savePatient}>{editPet ? 'Save changes' : 'Save patient'}</Button>
          </div>
        </div>
        )}
      </Modal>


      {/* Edit owner modal */}
      <Modal open={ownerOpen} onClose={() => { setOwnerOpen(false); setEditOwnerObj(null); setOwnerErrors({}); setOwnerSaveError(''); }} title="Edit owner">
        <div className="space-y-4">
          {ownerSaveError && (
            <div className="rounded-xl border border-coral/25 bg-coral/10 px-3.5 py-2.5 text-xs font-medium text-coral">
              {ownerSaveError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Full name" required error={ownerErrors.name}>
              <Input
                value={ownerForm.name}
                onChange={(e) => {
                  setOwnerForm((f) => ({ ...f, name: e.target.value }));
                  if (ownerErrors.name) setOwnerErrors((prev) => ({ ...prev, name: '' }));
                }}
                placeholder="Jane Doe"
              />
            </Field>
            <Field label="Phone" required error={ownerErrors.phone}>
              <Input
                value={ownerForm.phone}
                onChange={(e) => {
                  setOwnerForm((f) => ({ ...f, phone: e.target.value }));
                  if (ownerErrors.phone) setOwnerErrors((prev) => ({ ...prev, phone: '' }));
                }}
                placeholder="+1 415 555 0100"
              />
            </Field>
            {patientSignupOpen && (
              <Field label="Portal Email">
                <Input
                  type="email"
                  value={ownerForm.email}
                  onChange={(e) => setOwnerForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="owner@example.com"
                />
              </Field>
            )}
          </div>
          <Field label="Address"><Textarea rows={2} value={ownerForm.address} onChange={(e) => setOwnerForm((f) => ({ ...f, address: e.target.value }))} placeholder="123 Main St, Springfield" /></Field>
          <Field label="Notes"><Textarea rows={2} value={ownerForm.notes} onChange={(e) => setOwnerForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Additional notes about the owner…" /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => { setOwnerOpen(false); setEditOwnerObj(null); setOwnerErrors({}); }}>Cancel</Button>
            <Button onClick={saveOwner}>Save owner</Button>
          </div>
        </div>
      </Modal>

      {/* Pet profile drawer */}
      {detailPet && db && (
        <PetProfileDrawer
          pet={detailPet}
          owner={ownerOf(detailPet.ownerId)}
          appointments={apptsOf(detailPet.id)}
          invoices={invoicesOf(detailPet.id)}
          db={db}
          onClose={() => setDetailPet(null)}
          onEdit={() => { openEdit(detailPet); setDetailPet(null); }}
          onDelete={async () => { const ok = await deletePet(detailPet.id); if (ok) setDetailPet(null); }}
          onUpdate={updatePet}
        />
      )}
    </Shell>
  );
}
