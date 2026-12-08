'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  User, Mail, Phone, Lock, MapPin, Eye, EyeOff, Plus, Trash2,
  PawPrint, ShieldAlert, ArrowRight, CheckCircle2, AlertCircle, HeartPulse,
} from 'lucide-react';
import { CrelosiaWordmark } from '../../components/crelosia-logo';
import { Field, Input, Select, DateInput, NumberInput, Textarea, Button, Card } from '../../components/ui';
import { authFetch, storeAuthSession } from '../../lib/auth';

type PetDraft = {
  key: string;
  name: string;
  species: string;
  breed: string;
  gender: 'Male' | 'Female' | 'Other' | 'Unknown';
  color: string;
  birthDate: string;
  weightKg: string;
  sterilized: boolean;
  dietType: string;
  microchipNumber: string;
  allergies: string;
  conditions: string;
  notes: string;
};

const speciesOptions = ['Dog', 'Cat', 'Rabbit', 'Bird', 'Reptile', 'Other'];
const dietOptions = ['Standard', 'Hypoallergenic', 'Prescription Renal', 'Senior', 'Puppy/Kitten', 'Raw', 'Vegetarian'];

function emptyPetDraft(): PetDraft {
  return {
    key: `pet-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    species: 'Dog',
    breed: '',
    gender: 'Male',
    color: '',
    birthDate: '',
    weightKg: '',
    sterilized: false,
    dietType: 'Standard',
    microchipNumber: '',
    allergies: '',
    conditions: '',
    notes: '',
  };
}

export default function HospitalPatientSignupPage() {
  const params = useParams();
  const router = useRouter();
  const hospitalSlug = String(params?.hospitalSlug || '').trim();

  const [checking, setChecking] = useState(true);
  const [clinicValid, setClinicValid] = useState(false);
  const [clinicType, setClinicType] = useState<'veterinary' | 'human'>('veterinary');
  const [linkError, setLinkError] = useState('');

  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Owner details (matching Admin register modal + account login fields)
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactRelation, setEmergencyContactRelation] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');

  // Multi-pet builder
  const [pets, setPets] = useState<PetDraft[]>([emptyPetDraft()]);

  useEffect(() => {
    let active = true;
    if (!hospitalSlug) {
      setChecking(false);
      setLinkError('Invalid registration link.');
      return;
    }
    authFetch(`/public/hospitals/${encodeURIComponent(hospitalSlug)}`)
      .then((res) => {
        if (!active) return;
        setClinicValid(Boolean(res?.ok));
        setClinicType(res?.clinicType === 'human' ? 'human' : 'veterinary');
        setLinkError('');
      })
      .catch((err) => {
        if (!active) return;
        setClinicValid(false);
        setLinkError((err as Error).message || 'This registration link is invalid or currently unavailable.');
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [hospitalSlug]);

  const isHuman = clinicType === 'human';

  const patchPet = (key: string, field: keyof PetDraft, value: string | boolean) => {
    setPets((prev) => prev.map((p) => (p.key === key ? { ...p, [field]: value } : p)));
  };

  const addAnotherPet = () => {
    setPets((prev) => [...prev, emptyPetDraft()]);
  };

  const removePet = (key: string) => {
    setPets((prev) => (prev.length <= 1 ? prev : prev.filter((p) => p.key !== key)));
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !phone.trim() || !email.trim()) {
      setError('Full name, phone number, and email address are required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    const validPets = pets.filter((p) => p.name.trim());
    if (validPets.length === 0) {
      setError(isHuman ? 'Please enter patient full name.' : 'Please enter details for at least one pet.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authFetch(`/public/signup/${encodeURIComponent(hospitalSlug)}`, {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim().toLowerCase(),
          password,
          address: address.trim(),
          emergencyContactName: emergencyContactName.trim(),
          emergencyContactRelation: emergencyContactRelation.trim(),
          emergencyContactPhone: emergencyContactPhone.trim(),
          pets: validPets.map((p) => ({
            name: p.name.trim(),
            species: isHuman ? 'Human' : p.species,
            breed: isHuman ? '' : p.breed.trim(),
            gender: p.gender,
            color: p.color.trim(),
            birthDate: p.birthDate,
            weightKg: p.weightKg ? Number(p.weightKg) : 0,
            sterilized: isHuman ? false : p.sterilized,
            dietType: p.dietType,
            microchipNumber: p.microchipNumber.trim(),
            allergies: p.allergies.trim(),
            conditions: p.conditions.trim(),
            chronicDiseases: p.conditions.trim(),
            notes: p.notes.trim(),
          })),
        }),
      });
      storeAuthSession(res);
      router.push('/portal');
    } catch (err) {
      setError((err as Error).message || 'Could not complete registration. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas px-4 py-8 md:py-10">
      <div className="max-w-3xl mx-auto">
        {/* Strictly show Crelosia brand name & logo on signup */}
        <div className="flex flex-col items-center text-center mb-6">
          <CrelosiaWordmark />
          <p className="text-xs text-ink/55 mt-2">
            Patient Self-Registration &amp; Online Appointment Portal
          </p>
        </div>

        {checking ? (
          <Card className="p-10 text-center text-sm text-ink/55">
            Verifying registration link...
          </Card>
        ) : !clinicValid ? (
          <Card className="p-8 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-coral/15 text-coral flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-ink">Link Unavailable</h1>
            <p className="text-sm text-ink/60 mt-1">{linkError}</p>
            <div className="mt-5">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-plum text-white text-xs font-semibold"
              >
                Go to Sign In <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </Card>
        ) : (
          <Card className="p-6 md:p-8 shadow-sm">
            <div className="pb-5 mb-6 border-b border-line">
              <h1 className="text-xl font-bold text-ink">
                {isHuman ? 'Patient Registration' : 'Pet Parent & Patient Registration'}
              </h1>
              <p className="text-xs text-ink/55 mt-0.5">
                Register your profile and pets to book appointments, view reports, and download certificates.
              </p>
            </div>

            {error && (
              <div className="mb-5 flex items-start gap-2 text-xs font-medium text-coral bg-coral/10 border border-coral/25 rounded-xl px-3.5 py-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSignup} className="space-y-6">
                {/* 1. Owner & Account Information */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-plum">
                    <User className="w-4 h-4" />
                    {isHuman ? '1. Account & Contact Details' : '1. Owner & Account Details'}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Full Name" required>
                      <Input icon={User} value={name} onChange={(e) => setName(e.target.value)} placeholder="Kavita Joshi" />
                    </Field>
                    <Field label="Phone / WhatsApp Number" required>
                      <Input icon={Phone} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
                    </Field>
                    <Field label="Email Address (for Login)" required>
                      <Input type="email" icon={Mail} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="kavita@example.com" />
                    </Field>
                    <Field label="Create Password" required hint="Minimum 6 characters">
                      <div className="relative">
                        <Input
                          type={showPass ? 'text' : 'password'}
                          icon={Lock}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Create a strong password"
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass(!showPass)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-ink/40 hover:text-ink"
                        >
                          {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </Field>
                  </div>

                  <Field label="Residential Address">
                    <Input icon={MapPin} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / Flat No., Street, City" />
                  </Field>

                  <div className="pt-2">
                    <div className="text-[11px] font-semibold text-ink/50 uppercase tracking-wide mb-2">
                      Emergency Contact (Optional)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Field label="Contact Name">
                        <Input value={emergencyContactName} onChange={(e) => setEmergencyContactName(e.target.value)} placeholder="Family member name" />
                      </Field>
                      <Field label="Relationship">
                        <Input value={emergencyContactRelation} onChange={(e) => setEmergencyContactRelation(e.target.value)} placeholder="Spouse / Parent" />
                      </Field>
                      <Field label="Emergency Phone">
                        <Input value={emergencyContactPhone} onChange={(e) => setEmergencyContactPhone(e.target.value)} placeholder="+91 98765 00000" />
                      </Field>
                    </div>
                  </div>
                </div>

                {/* 2. Multi-Pet Section */}
                <div className="border-t border-line pt-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-plum">
                      <PawPrint className="w-4 h-4" />
                      {isHuman ? '2. Patient Profile' : `2. Pet Details (${pets.length})`}
                    </div>
                    {!isHuman && (
                      <Button type="button" size="sm" variant="outline" onClick={addAnotherPet}>
                        <Plus className="w-3.5 h-3.5" /> Add Another Pet
                      </Button>
                    )}
                  </div>

                  <div className="space-y-4">
                    {pets.map((pet, idx) => (
                      <div key={pet.key} className="rounded-2xl border border-line bg-canvas/50 p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-bold text-ink flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-full bg-lilac text-plum flex items-center justify-center text-[11px]">
                              {idx + 1}
                            </span>
                            {isHuman ? 'Patient Information' : `Pet #${idx + 1}${pet.name ? ` — ${pet.name}` : ''}`}
                          </div>
                          {pets.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removePet(pet.key)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-coral hover:underline"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Remove
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <Field label={isHuman ? 'Patient Full Name' : 'Pet Name'} required>
                            <Input
                              value={pet.name}
                              onChange={(e) => patchPet(pet.key, 'name', e.target.value)}
                              placeholder={isHuman ? 'Aarav Patel' : 'Rocky'}
                            />
                          </Field>

                          {!isHuman && (
                            <>
                              <Field label="Species" required>
                                <Select
                                  value={pet.species}
                                  onChange={(e) => patchPet(pet.key, 'species', e.target.value)}
                                >
                                  {speciesOptions.map((s) => <option key={s}>{s}</option>)}
                                </Select>
                              </Field>
                              <Field label="Breed">
                                <Input
                                  value={pet.breed}
                                  onChange={(e) => patchPet(pet.key, 'breed', e.target.value)}
                                  placeholder="Golden Retriever"
                                />
                              </Field>
                            </>
                          )}

                          <Field label="Gender">
                            <Select
                              value={pet.gender}
                              onChange={(e) => patchPet(pet.key, 'gender', e.target.value as PetDraft['gender'])}
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                              <option value="Unknown">Unknown</option>
                            </Select>
                          </Field>

                          {!isHuman && (
                            <Field label="Color / Coat">
                              <Input
                                value={pet.color}
                                onChange={(e) => patchPet(pet.key, 'color', e.target.value)}
                                placeholder="Golden / Black & Tan"
                              />
                            </Field>
                          )}

                          <Field label="Date of Birth">
                            <DateInput
                              value={pet.birthDate}
                              onChange={(e) => patchPet(pet.key, 'birthDate', e.target.value)}
                              allowPast
                            />
                          </Field>

                          <Field label="Weight (kg)">
                            <NumberInput
                              step={0.1}
                              min={0}
                              value={pet.weightKg}
                              onChange={(e) => patchPet(pet.key, 'weightKg', e.target.value)}
                              placeholder="12.5"
                            />
                          </Field>

                          {!isHuman && (
                            <>
                              <Field label="Diet Type">
                                <Select
                                  value={pet.dietType}
                                  onChange={(e) => patchPet(pet.key, 'dietType', e.target.value)}
                                >
                                  {dietOptions.map((d) => <option key={d}>{d}</option>)}
                                </Select>
                              </Field>
                              <Field label="Microchip Number">
                                <Input
                                  value={pet.microchipNumber}
                                  onChange={(e) => patchPet(pet.key, 'microchipNumber', e.target.value)}
                                  placeholder="Optional microchip ID"
                                />
                              </Field>
                            </>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <Field label="Known Allergies">
                            <Input
                              icon={ShieldAlert}
                              value={pet.allergies}
                              onChange={(e) => patchPet(pet.key, 'allergies', e.target.value)}
                              placeholder="e.g. Chicken, Penicillin, Sulfa drugs (or None)"
                            />
                          </Field>
                          <Field label="Existing Medical Conditions">
                            <Input
                              icon={HeartPulse}
                              value={pet.conditions}
                              onChange={(e) => patchPet(pet.key, 'conditions', e.target.value)}
                              placeholder="e.g. Seasonal dermatitis, Diabetes"
                            />
                          </Field>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                          <Field label="Additional Notes">
                            <Textarea
                              rows={2}
                              value={pet.notes}
                              onChange={(e) => patchPet(pet.key, 'notes', e.target.value)}
                              placeholder="Behavioral notes, vaccination history, food preferences..."
                            />
                          </Field>
                          {!isHuman && (
                            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer select-none pt-2">
                              <input
                                type="checkbox"
                                checked={pet.sterilized}
                                onChange={(e) => patchPet(pet.key, 'sterilized', e.target.checked)}
                                className="w-4 h-4 rounded accent-plum"
                              />
                              Spayed / Neutered (Sterilized)
                            </label>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
                  <div className="flex items-center gap-1.5 text-xs text-ink/55">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Your account &amp; pets will be linked privately to this clinic.
                  </div>
                  <Button type="submit" disabled={submitting} className="px-6 h-10">
                    {submitting ? 'Creating Account...' : 'Complete Registration'}
                    {!submitting && <ArrowRight className="w-4 h-4" />}
                  </Button>
                </div>
              </form>
          </Card>
        )}
      </div>
    </div>
  );
}
