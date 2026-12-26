'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Users, Plus, Mail, Phone, Edit2, Trash2, Lock, Ban, CheckCircle2,
  Clock, ShieldCheck, Search, RotateCcw,
} from 'lucide-react';
import Shell from '../components/Shell';
import { Card, Badge, Button, EmptyState, Modal, Field, Input, Select, StatCard, Tabs, Switch } from '../components/ui';
import { useDB, Staff, newId } from '../lib/store';
import { useAuth, updateStaffStatus, setStaffPassword, refreshUser } from '../lib/auth';
import { useSettings } from '../lib/settings';
import {
  staffRoleOptions, allRoles, rolesForClinicType,
  ALL_PAGE_TOGGLES, getDefaultPagesForRole, getEffectiveStaffPages,
  type Role, type Module, type PagePermissionsMap,
} from '../lib/platform';
import { useHospital, isPageAllowed } from '../lib/hospital';
import { confirmDelete, showAlert } from '../lib/helpers';

const statuses: Staff['status'][] = ['Active', 'On leave', 'Inactive', 'Suspended'];

export default function StaffPage() {
  const { user } = useAuth();
  const { db, create, update, remove, refresh } = useDB();
  const { settings } = useSettings();
  const { hospital, clinicType, isHuman, branchNames, branchEnabled } = useHospital();
  const roleChoices = rolesForClinicType(clinicType);
  const [activeTab, setActiveTab] = useState<'directory' | 'permissions'>('directory');
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [permSearch, setPermSearch] = useState('');
  const [permStatus, setPermStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [permError, setPermError] = useState('');
  const [open, setOpen] = useState(false);
  const [editStaff, setEditStaff] = useState<Staff | null>(null);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    name: '',
    role: roleChoices[0] || staffRoleOptions[0],
    branch: branchNames[0] || 'Main Branch',
    phone: '',
    email: '',
    password: '',
    shift: 'Mon–Fri 09:00–17:00',
    status: 'Active' as Staff['status'],
  });

  useEffect(() => { refresh(); }, [refresh]);

  const availablePageToggles = useMemo(
    () =>
      ALL_PAGE_TOGGLES.filter((page) => {
        if (isHuman && page.vetOnly) return false;
        return isPageAllowed(hospital, page.key);
      }),
    [hospital, isHuman],
  );

  const staffList = db?.staff || [];
  const filteredPermStaff = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    if (!q) return staffList;
    return staffList.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q),
    );
  }, [staffList, permSearch]);

  useEffect(() => {
    if (!selectedStaffId && staffList.length > 0) {
      const firstNonAdmin = staffList.find((s) => !['Super Admin', 'Admin', 'Clinic Owner'].includes(s.role));
      setSelectedStaffId((firstNonAdmin || staffList[0]).id);
    } else if (selectedStaffId && staffList.length > 0 && !staffList.some((s) => s.id === selectedStaffId)) {
      setSelectedStaffId(staffList[0].id);
    }
  }, [staffList, selectedStaffId]);

  if (!db) return <Shell module="staff" title="Staff"><div className="text-sm text-ink/50">Loading...</div></Shell>;

  const isAdmin = user?.role === 'Super Admin' || user?.role === 'Admin' || user?.role === 'Clinic Owner';
  const isSuperAdmin = isAdmin;
  const fmtMoney = (n: number) => `${settings.currencySymbol}${n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  const hasCustomPermissions = (s: Staff): boolean => {
    if (!s.pagePermissions || typeof s.pagePermissions !== 'object') return false;
    const defaults = getDefaultPagesForRole(s.role as Role);
    return availablePageToggles.some(
      (p) => typeof s.pagePermissions?.[p.key] === 'boolean' && s.pagePermissions[p.key] !== defaults[p.key],
    );
  };

  const countEnabledPages = (s: Staff): number => {
    const effective = getEffectiveStaffPages(s.role as Role, s.pagePermissions);
    return availablePageToggles.filter((p) => effective[p.key]).length;
  };

  const savePermissionsForStaff = async (s: Staff, nextPermissions: PagePermissionsMap | null) => {
    setPermStatus('saving');
    setPermError('');
    try {
      await update('staff', s.id, { pagePermissions: nextPermissions });
      if (s.id === user?.id) {
        await refreshUser();
      }
      setPermStatus('saved');
    } catch (err) {
      setPermStatus('error');
      setPermError((err as Error).message || 'Failed to update permissions.');
    }
  };

  const handleTogglePage = async (s: Staff, mod: Module, nextVal: boolean) => {
    if (s.id === user?.id && mod === 'staff' && !nextVal) return;
    const currentEffective = getEffectiveStaffPages(s.role as Role, s.pagePermissions);
    const updatedMap: PagePermissionsMap = {
      ...currentEffective,
      [mod]: nextVal,
    };
    const defaults = getDefaultPagesForRole(s.role as Role);
    const matchesAllDefaults = availablePageToggles.every((p) => updatedMap[p.key] === defaults[p.key]);
    await savePermissionsForStaff(s, matchesAllDefaults ? null : updatedMap);
  };

  const handleEnableAllPages = async (s: Staff) => {
    const currentEffective = getEffectiveStaffPages(s.role as Role, s.pagePermissions);
    const nextMap: PagePermissionsMap = { ...currentEffective };
    for (const p of availablePageToggles) {
      nextMap[p.key] = true;
    }
    await savePermissionsForStaff(s, nextMap);
  };

  const handleResetToRoleDefault = async (s: Staff) => {
    await savePermissionsForStaff(s, null);
  };

  const selectedPermStaff = staffList.find((s) => s.id === selectedStaffId) || staffList[0] || null;
  const formRoleDefaults = getDefaultPagesForRole(form.role as Role);
  const formDefaultCount = availablePageToggles.filter((p) => formRoleDefaults[p.key]).length;

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const openNew = () => {
    setEditStaff(null);
    setFormError('');
    setForm({
      name: '', role: roleChoices[0] || staffRoleOptions[0],
      branch: branchNames[0] || 'Main Branch',
      phone: '', email: '', password: '', shift: 'Mon–Fri 09:00–17:00',
      status: 'Active',
    });
    setOpen(true);
  };

  const openEdit = (s: Staff) => {
    setEditStaff(s);
    setFormError('');
    setForm({
      name: s.name, role: s.role as typeof staffRoleOptions[number],
      branch: s.branch || branchNames[0] || 'Main Branch',
      phone: s.phone, email: s.email, password: '',
      shift: s.shift, status: s.status,
    });
    setOpen(true);
  };

  const saveStaff = async () => {
    if (!form.name) return;
    if (!editStaff && form.password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    const { password, ...fields } = form;
    const assignedBranch = form.branch || editStaff?.branch || branchNames[0] || 'Main Branch';
    const roleChanged = Boolean(editStaff && editStaff.role !== form.role);
    const payload = {
      ...fields,
      branch: assignedBranch,
      branchAccess: editStaff?.branchAccess?.length ? editStaff.branchAccess : [assignedBranch],
      pagePermissions: roleChanged ? null : (editStaff?.pagePermissions ?? null),
      hireDate: editStaff?.hireDate || '',
      department: editStaff?.department || '',
      employmentType: editStaff?.employmentType || 'Full-time',
      baseSalary: editStaff?.baseSalary || 0,
      allowances: editStaff?.allowances || 0,
      bankAccount: editStaff?.bankAccount || '',
      emergencyContactName: editStaff?.emergencyContactName || '',
      emergencyContactPhone: editStaff?.emergencyContactPhone || '',
      address: editStaff?.address || '',
      dateOfBirth: editStaff?.dateOfBirth || '',
      gender: editStaff?.gender || '' as Staff['gender'],
      nationalId: editStaff?.nationalId || '',
      leaveBalance: editStaff?.leaveBalance || { annual: 0, sick: 0, personal: 0 },
      shiftSchedule: editStaff?.shiftSchedule || [],
      attendance: editStaff?.attendance || [],
      leaveRequests: editStaff?.leaveRequests || [],
      payroll: editStaff?.payroll || [],
      performanceReviews: editStaff?.performanceReviews || [],
      documents: editStaff?.documents || [],
      bonuses: editStaff?.bonuses || [],
      activityLog: editStaff?.activityLog || [],
    };
    if (editStaff) {
      try {
        await update('staff', editStaff.id, payload);
        if (editStaff.id === user?.id) {
          await refreshUser();
        }
      } catch (err) {
        setFormError((err as Error).message);
        return;
      }
    } else {
      const id = newId('stf');
      try {
        const created = await create('staff', { id, ...payload } as Staff);
        await setStaffPassword(created.id, password);
      } catch (err) {
        setFormError((err as Error).message);
        return;
      }
    }
    setOpen(false);
    setEditStaff(null);
  };

  const changeStatus = async (s: Staff, newStatus: Staff['status']) => {
    try {
      await updateStaffStatus(s.id, newStatus);
      update('staff', s.id, { status: newStatus });
    } catch (err) {
      await showAlert((err as Error).message, 'Staff Status Error');
    }
  };

  const deleteStaff = async (id: string) => {
    const s = db.staff.find((x) => x.id === id);
    const name = s ? `staff member "${s.name}"` : 'this staff member';
    if (!await confirmDelete(name, 'Their access and records will be removed.')) return;
    remove('staff', id);
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case 'Active': return <CheckCircle2 className="w-3.5 h-3.5" />;
      case 'Suspended': return <Ban className="w-3.5 h-3.5" />;
      case 'Inactive': return <Lock className="w-3.5 h-3.5" />;
      default: return null;
    }
  };

  const activeCount = db.staff.filter((s) => s.status === 'Active').length;
  const onLeaveCount = db.staff.filter((s) => s.status === 'On leave').length;
  const totalPayroll = db.staff.reduce((sum, s) => {
    const latest = s.payroll?.[s.payroll.length - 1];
    return sum + (latest?.netPay || 0);
  }, 0);

  return (
    <Shell module="staff" title="Staff & HR" subtitle="Team management & page permissions">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard icon={Users} label="Total staff" value={String(db.staff.length)} tone="plum" />
        <StatCard icon={CheckCircle2} label="Active" value={String(activeCount)} tone="plum" />
        <StatCard icon={Clock} label="On leave" value={String(onLeaveCount)} tone="amber" />
        {/* <StatCard icon={DollarSign} label="Monthly payroll" value={fmtMoney(totalPayroll)} tone="coral" /> */}
      </div>

      {isAdmin && (
        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          tabs={[
            { key: 'directory', label: 'Staff Directory', icon: Users, count: db.staff.length },
            { key: 'permissions', label: 'Permissions', icon: ShieldCheck },
          ]}
        />
      )}

      {activeTab === 'directory' && (
        <>
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-ink/60">{db.staff.length} staff members</p>
            {isSuperAdmin && <Button onClick={openNew}><Plus className="w-4 h-4" /> Add staff</Button>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {db.staff.map((s) => {
              const canEditThis = isSuperAdmin;
              const isCustomPerm = hasCustomPermissions(s);
              const enabledPages = countEnabledPages(s);
              return (
                <Card key={s.id} className="p-4 group">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-coral/15 text-coral flex items-center justify-center text-sm font-semibold shrink-0">
                      {s.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-semibold text-ink truncate">{s.name}</div>
                        <div className="flex items-center gap-1 transition-opacity">
                          {canEditThis && (
                            <button
                              type="button"
                              title="Manage Page Permissions"
                              onClick={() => {
                                setSelectedStaffId(s.id);
                                setActiveTab('permissions');
                              }}
                              className="w-7 h-7 rounded-lg hover:bg-lilac text-ink/40 hover:text-plum flex items-center justify-center transition-colors"
                            >
                              <ShieldCheck className="w-4 h-4" />
                            </button>
                          )}
                          {canEditThis && (
                            <button onClick={() => openEdit(s)} className="w-7 h-7 rounded-lg hover:bg-canvas text-ink/40 hover:text-ink flex items-center justify-center transition-colors">
                              <Edit2 className="w-5 h-5" />
                            </button>
                          )}
                          {isSuperAdmin && !['Super Admin', 'Admin'].includes(s.role) && (
                            <button onClick={() => deleteStaff(s.id)} className="w-7 h-7 rounded-lg hover:bg-coral/10 text-ink/40 hover:text-coral flex items-center justify-center transition-colors">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span className="text-[11px] text-ink/50">{s.role}</span>
                        {isAdmin && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${isCustomPerm ? 'bg-amber-100 text-amber-800' : 'bg-lilac/70 text-plum'}`}>
                            {isCustomPerm ? `Custom (${enabledPages}/${availablePageToggles.length})` : `${enabledPages} pages`}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5"><Badge status={s.status} /></div>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-line text-[11px] text-ink/60 space-y-1">
                    <div className="flex items-center gap-1.5"><Phone className="w-3 h-3" /> {s.phone || '—'}</div>
                    <div className="flex items-center gap-1.5 truncate"><Mail className="w-3 h-3" /> {s.email || '—'}</div>
                    <div className="text-ink/40 pt-0.5">Shift: {s.shift || '—'}</div>
                    {s.hireDate && <div className="text-ink/40">Hired: {s.hireDate}</div>}
                    {s.department && <div className="text-ink/40">Dept: {s.department}</div>}
                  </div>
                  {canEditThis && !['Super Admin', 'Admin'].includes(s.role) && (
                    <div className="mt-3 pt-3 border-t border-line flex gap-1.5">
                      {statuses.map((st) => (
                        <button
                          key={st}
                          onClick={() => changeStatus(s, st)}
                          className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-medium transition-colors ${
                            s.status === st ? 'bg-lilac text-plum ring-1 ring-plum/20' : 'text-ink/50 hover:bg-canvas'
                          }`}
                        >
                          {statusIcon(st)}
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
          {db.staff.length === 0 && <Card><EmptyState icon={Users} title="No staff yet" /></Card>}
        </>
      )}

      {isAdmin && activeTab === 'permissions' && (
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-5 items-start">
          {/* Staff selector list */}
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-ink">Select Staff Member</h3>
                <p className="text-[11px] text-ink/50">Manage page access per person</p>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-lilac text-plum">
                {staffList.length}
              </span>
            </div>

            <div className="relative mb-3">
              <Search className="w-3.5 h-3.5 text-ink/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={permSearch}
                onChange={(e) => setPermSearch(e.target.value)}
                placeholder="Search name, role, email..."
                className="pl-8 text-xs h-9"
              />
            </div>

            <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-0.5">
              {filteredPermStaff.length === 0 ? (
                <div className="py-8 text-center text-xs text-ink/50">
                  No staff members match your search.
                </div>
              ) : filteredPermStaff.map((s) => {
                const isSelected = selectedPermStaff?.id === s.id;
                const isCustom = hasCustomPermissions(s);
                const enabledCount = countEnabledPages(s);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedStaffId(s.id);
                      setPermStatus('idle');
                      setPermError('');
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-center gap-2.5 ${
                      isSelected
                        ? 'bg-lilac/60 border-plum/30 ring-1 ring-plum/15'
                        : 'bg-surface border-line hover:bg-canvas/70'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-semibold shrink-0 ${
                      isSelected ? 'bg-plum text-white' : 'bg-coral/15 text-coral'
                    }`}>
                      {s.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-ink truncate">{s.name}</div>
                      <div className="text-[11px] text-ink/50 truncate">{s.role}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`block text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                        isCustom ? 'bg-amber-100 text-amber-800' : 'bg-canvas text-ink/60 border border-line'
                      }`}>
                        {isCustom ? 'Custom' : 'Default'}
                      </span>
                      <span className="block text-[10px] text-ink/45 mt-0.5">
                        {enabledCount}/{availablePageToggles.length}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Page permissions toggles panel */}
          <Card className="p-5">
            {!selectedPermStaff ? (
              <EmptyState icon={ShieldCheck} title="No staff selected" hint="Add a staff member first to manage their page permissions." />
            ) : (
              (() => {
                const effectiveMap = getEffectiveStaffPages(selectedPermStaff.role as Role, selectedPermStaff.pagePermissions);
                const roleDefaults = getDefaultPagesForRole(selectedPermStaff.role as Role);
                const isCustom = hasCustomPermissions(selectedPermStaff);
                const enabledCount = countEnabledPages(selectedPermStaff);

                return (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-line">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-semibold text-ink truncate">{selectedPermStaff.name}</h3>
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-lilac text-plum">
                            {selectedPermStaff.role}
                          </span>
                          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                            isCustom ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}>
                            {isCustom ? 'Custom Overrides Active' : `Using ${selectedPermStaff.role} Role Defaults`}
                          </span>
                        </div>
                        <p className="text-xs text-ink/50 mt-1">
                          {enabledCount} of {availablePageToggles.length} pages enabled · Punch In / Out is enabled by default for all staff roles.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        {permStatus === 'saving' && (
                          <span className="text-xs font-medium text-ink/50">Saving...</span>
                        )}
                        {permStatus === 'saved' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                          </span>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={!isCustom || permStatus === 'saving'}
                          onClick={() => handleResetToRoleDefault(selectedPermStaff)}
                          icon={RotateCcw}
                        >
                          Reset to {selectedPermStaff.role} Default
                        </Button>
                        <Button
                          variant="soft"
                          size="sm"
                          disabled={enabledCount === availablePageToggles.length || permStatus === 'saving'}
                          onClick={() => handleEnableAllPages(selectedPermStaff)}
                        >
                          Enable All
                        </Button>
                      </div>
                    </div>

                    {permStatus === 'error' && permError && (
                      <div className="p-3 rounded-xl bg-coral/10 border border-coral/25 text-xs text-coral">
                        {permError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                      {availablePageToggles.map((page) => {
                        const checked = Boolean(effectiveMap[page.key]);
                        const defaultVal = Boolean(roleDefaults[page.key]);
                        const overridden = checked !== defaultVal;
                        const isSelfStaffLock = selectedPermStaff.id === user?.id && page.key === 'staff';
                        return (
                          <div
                            key={page.key}
                            className={`flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border transition-colors ${
                              checked
                                ? overridden
                                  ? 'bg-amber-50/40 border-amber-300/80 text-ink'
                                  : 'bg-surface border-plum/20 text-ink'
                                : overridden
                                  ? 'bg-coral/5 border-coral/25 text-ink/60'
                                  : 'bg-canvas/60 border-line text-ink/50'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{page.label}</div>
                              <div className="text-[10.5px] text-ink/45 flex items-center gap-1.5 flex-wrap mt-0.5">
                                <span>{page.category}</span>
                                <span>·</span>
                                <span>Default: {defaultVal ? 'ON' : 'OFF'}</span>
                                {overridden && (
                                  <span className="text-amber-700 font-semibold">· Custom</span>
                                )}
                                {isSelfStaffLock && (
                                  <span className="text-plum font-semibold">· Required</span>
                                )}
                              </div>
                            </div>
                            <Switch
                              checked={checked}
                              disabled={isSelfStaffLock || permStatus === 'saving'}
                              onChange={(val) => handleTogglePage(selectedPermStaff, page.key, val)}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()
            )}
          </Card>
        </div>
      )}

      <Modal
        open={open}
        onClose={() => { setOpen(false); setEditStaff(null); }}
        title={editStaff ? 'Edit staff member' : 'Add staff member'}
      >
        <div className="space-y-3">
          <Field label="Full name">
            <Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Dr. Maya Rivera" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role">
              <Select value={form.role} onChange={(e) => set('role', e.target.value)}>
                {(user?.isRootSuperAdmin ? allRoles : ['Admin', ...roleChoices]).map((r) => <option key={r}>{r}</option>)}
              </Select>
            </Field>
            {branchEnabled && (
              <Field label="Branch">
                <Select value={form.branch} onChange={(e) => set('branch', e.target.value)}>
                  {branchNames.map((b) => <option key={b} value={b}>{b}</option>)}
                </Select>
              </Field>
            )}
            <Field label="Phone">
              <Input type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+1 415 555 0200" />
            </Field>
            <Field label="Email">
              <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="doctor@crelosia.com" />
            </Field>
            {!editStaff && (
              <Field label="Password">
                <Input type="password" value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="At least 6 characters" />
              </Field>
            )}
            <Field label="Status">
              <Select value={form.status} onChange={(e) => set('status', e.target.value)}>
                {statuses.map((s) => <option key={s}>{s}</option>)}
              </Select>
            </Field>
            <Field label="Shift">
              <Input value={form.shift} onChange={(e) => set('shift', e.target.value)} placeholder="Mon–Fri 09:00–17:00" />
            </Field>
          </div>
          {/* <div className="p-3 rounded-xl bg-lilac/40 border border-plum/15 text-xs text-ink/75 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-plum shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-ink">
                Default role permissions: {formDefaultCount}/{availablePageToggles.length} pages (includes Punch In / Out)
              </div>
              <div className="text-[11px] text-ink/55 mt-0.5">
                {editStaff && editStaff.role !== form.role
                  ? `Role changed from ${editStaff.role} to ${form.role} — page access will reset to ${form.role} defaults.`
                  : 'You can customize individual page toggles for this staff member anytime in the Permissions tab.'}
              </div>
            </div>
          </div> */}
          {formError && <p className="text-xs text-coral">{formError}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => { setOpen(false); setEditStaff(null); }}>Cancel</Button>
            <Button onClick={saveStaff}>{editStaff ? 'Save changes' : 'Add'}</Button>
          </div>
        </div>
      </Modal>
    </Shell>
  );
}
