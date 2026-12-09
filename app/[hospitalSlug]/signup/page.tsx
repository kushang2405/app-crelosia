'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  User, Mail, Phone, Lock, MapPin, Eye, EyeOff, Plus, Trash2,
  PawPrint, ShieldAlert, ArrowRight, CheckCircle2, AlertCircle, HeartPulse, Sparkles, Stethoscope,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CrelosiaIcon, CrelosiaWordmark } from '../../components/crelosia-logo';
import { Field, Input, Select, DateInput, NumberInput, Textarea, Button, Card, Switch } from '../../components/ui';
import { authFetch, storeAuthSession } from '../../lib/auth';
import { APPLE_SPRINGS, useAppleReducedMotion } from '../../lib/apple-motion';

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
  const reduced = useAppleReducedMotion();

  const [checking, setChecking] = useState(true);
  const [clinicValid, setClinicValid] = useState(false);
  const [clinicType, setClinicType] = useState<'veterinary' | 'human'>('veterinary');
  const [linkError, setLinkError] = useState('');

  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactRelation, setEmergencyContactRelation] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');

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
    <div className="min-h-screen bg-canvas relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-plum/[0.06] blur-3xl"
      />

      {/* Translucent Apple Top Bar */}
      <header className="sticky top-0 z-20 apple-glass border-b border-ink/[0.06] px-4 md:px-8 h-14 flex items-center justify-between">
        <CrelosiaWordmark className="scale-[0.76] origin-left" />
        <Link
          href="/login"
          className="hv-lift inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface border border-ink/[0.08] text-xs font-semibold text-ink shadow-apple-sm"
        >
          Existing account? <span className="text-plum">Sign In</span>
        </Link>
      </header>

      <div className="relative max-w-4xl mx-auto px-4 py-8 md:py-10">
        {checking ? (
          <Card className="p-12 text-center text-sm text-ink/55">
            Verifying registration link...
          </Card>
        ) : !clinicValid ? (
          <Card className="p-9 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-coral/15 text-coral flex items-center justify-center mx-auto mb-3.5">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="apple-title text-lg font-bold text-ink">Link Unavailable</h1>
            <p className="text-sm text-ink/60 mt-1.5">{linkError}</p>
            <div className="mt-6">
              <Link
                href="/login"
                className="hv-lift inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-plum text-white text-xs font-semibold shadow-lift-sm"
              >
                Go to Sign In <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </Card>
        ) : (
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.ui}
            className="space-y-6"
          >
            {/* Modern Apple Gradient Onboarding Hero Banner */}
            <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-grape via-plum to-iris text-white p-6 sm:p-8 shadow-lift">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full bg-white/15 blur-2xl"
              />
              <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[11px] font-semibold mb-3">
                    {isHuman ? <Stethoscope className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {isHuman ? 'Patient Registration Portal' : 'Pet Parent Onboarding Portal'}
                  </div>
                  <h1 className="apple-title text-[24px] sm:text-[30px] font-bold tracking-[-0.025em]">
                    {isHuman ? 'Create Your Patient Profile' : 'Register Your Pets & Account'}
                  </h1>
                  <p className="text-[13px] text-white/80 mt-1 max-w-xl">
                    Book clinic visits, view lab diagnostics, and access medical certificates securely in one place.
                  </p>
                </div>
                <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 items-center justify-center shrink-0">
                  <CrelosiaIcon className="w-10 h-10" />
                </div>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 text-xs font-medium text-coral bg-coral/10 border border-coral/25 rounded-2xl px-4 py-3">
                <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSignup} className="space-y-6">
              {/* Section 1: Apple Inset Grouped Card */}
              <Card className="p-5 sm:p-7 space-y-5">
                <div className="flex items-center gap-3 pb-4 border-b border-ink/[0.06]">
                  <span className="w-7 h-7 rounded-full bg-plum text-white text-xs font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <h2 className="apple-heading text-[16px] font-semibold text-ink">
                      {isHuman ? 'Account & Contact Details' : 'Owner & Account Details'}
                    </h2>
                    <p className="text-xs text-ink/50">Used to sign in to your private Patient Portal</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                        className="[&_input]:pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass(!showPass)}
                        className="hv-icon absolute right-3 top-1/2 -translate-y-1/2 text-ink/40 hover:text-ink"
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </Field>
                </div>

                <Field label="Residential Address">
                  <Input icon={MapPin} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / Flat No., Street, City" />
                </Field>

                <div className="rounded-2xl bg-canvas/85 border border-ink/[0.06] p-4 space-y-3">
                  <div className="text-xs font-semibold text-ink/70">Emergency Contact (Optional)</div>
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
              </Card>

              {/* Section 2: Multi-Pet / Patient Inset Grouped Cards */}
              <Card className="p-5 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-ink/[0.06]">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-plum text-white text-xs font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div>
                      <h2 className="apple-heading text-[16px] font-semibold text-ink">
                        {isHuman ? 'Patient Medical Profile' : `Pet Profiles (${pets.length})`}
                      </h2>
                      <p className="text-xs text-ink/50">
                        {isHuman ? 'Add clinical details to speed up check-in' : 'Add one or more pets under your family account'}
                      </p>
                    </div>
                  </div>
                  {!isHuman && (
                    <Button type="button" size="sm" variant="soft" onClick={addAnotherPet}>
                      <Plus className="w-3.5 h-3.5" /> Add Another Pet
                    </Button>
                  )}
                </div>

                <div className="space-y-4">
                  <AnimatePresence initial={false}>
                    {pets.map((pet, idx) => (
                      <motion.div
                        key={pet.key}
                        layout={!reduced}
                        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                        transition={reduced ? APPLE_SPRINGS.reduced : APPLE_SPRINGS.snappy}
                        className="rounded-2xl border border-ink/[0.07] bg-canvas/75 p-4 sm:p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-semibold text-ink flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-lilac text-plum flex items-center justify-center text-[11px] font-bold">
                              <PawPrint className="w-3 h-3" />
                            </span>
                            {isHuman ? 'Patient Information' : `Pet #${idx + 1}${pet.name ? ` — ${pet.name}` : ''}`}
                          </div>
                          {pets.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removePet(pet.key)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-coral/10 text-xs font-medium text-coral hover:bg-coral hover:text-white transition-colors"
                            >
                              <Trash2 className="w-3 h-3" /> Remove
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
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

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                          <Field label="Additional Notes">
                            <Textarea
                              rows={2}
                              value={pet.notes}
                              onChange={(e) => patchPet(pet.key, 'notes', e.target.value)}
                              placeholder="Behavioral notes, vaccination history, food preferences..."
                            />
                          </Field>
                          {!isHuman && (
                            <div className="pt-2">
                              <Switch
                                checked={pet.sterilized}
                                onChange={(checked) => patchPet(pet.key, 'sterilized', checked)}
                                label="Spayed / Neutered"
                                hint="Mark if the pet is already sterilized"
                              />
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </Card>

              {/* Floating Submission Footer */}
              <div className="apple-glass rounded-2xl border border-ink/[0.07] p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 shadow-soft">
                <div className="flex items-center gap-2 text-xs text-ink/60">
                  <CheckCircle2 className="w-4 h-4 text-[#34C759] shrink-0" />
                  <span>Your account &amp; records are encrypted and linked privately to this clinic.</span>
                </div>
                <Button type="submit" size="lg" disabled={submitting}>
                  {submitting ? 'Creating Account...' : 'Complete Registration'}
                  {!submitting && <ArrowRight className="w-4 h-4 hv-slide" />}
                </Button>
              </div>
            </form>
          </motion.div>
        )}
      </div>
    </div>
  );
}
