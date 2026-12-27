'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  fetchDB,
  createItem,
  updateItem,
  deleteItem,
  todayISO,
  newId,
  type DB,
  type Owner,
  type Pet,
  type WeightEntry,
  type PetPhoto,
  type PetDocument,
  type FamilyMember,
  type EmergencyContact,
  type CommunicationLog,
  type NotificationItem,
  type FeedbackRecord,
  type Appointment,
  type MedRecord,
  type VitalSigns,
  type EMRAttachment,
  type SOAPNotes,
  type MedStock,
  type Invoice,
  type InvoiceItem,
  type Payment,
  type TaxLine,
  type CouponLine,
  type Expense,
  type Staff,
  type ShiftScheduleEntry,
  type AttendanceRecord,
  type LeaveRequest,
  type PayrollRecord,
  type PerformanceReview,
  type StaffDocument,
  type BonusRecord,
  type StaffActivityLog,
  type BoardingPet,
  type FeedingScheduleItem,
  type MedicationScheduleItem,
  type WalkingScheduleItem,
  type HealthCheck,
  type DailyPhoto,
  type CareNote,
  type GroomingAppt,
  type GroomingServiceItem,
  type GroomingProduct,
  type GroomingPhoto,
  type Vaccination,
  type Prescription,
  type PrescriptionItem,
  type Surgery,
  type StaffAssignment,
  type EquipmentItem,
  type AnesthesiaVital,
  type RecoveryVital,
  type LabTest,
  type LabResultParameter,
  type SampleTrackingEntry,
  type LabImage,
  type XrayImage,
  type XrayStudy,
  type Supplier,
  type Purchase,
  type PurchaseItem,
  type PharmacySale,
  type SaleItem,
  type Batch,
  type Warehouse,
  type InventoryItem,
  type TransferItem,
  type StockTransfer,
  type StockAdjustment,
  type Campaign,
  type Segment,
  type SegmentRule,
  type SegmentRuleField,
  type SiteMessage,
  type SiteReview,
  type Subscriber,
  type MessageAttachment,
  type Collection,
  type CollectionType as ApiCollectionType,
} from './api';
import { useAuth, type User } from './auth';
import type { Role } from './platform';

export type {
  Owner,
  Pet,
  WeightEntry,
  PetPhoto,
  PetDocument,
  FamilyMember,
  EmergencyContact,
  CommunicationLog,
  NotificationItem,
  FeedbackRecord,
  Appointment,
  MedRecord,
  VitalSigns,
  EMRAttachment,
  SOAPNotes,
  MedStock,
  Invoice,
  InvoiceItem,
  Payment,
  TaxLine,
  CouponLine,
  Expense,
  Staff,
  ShiftScheduleEntry,
  AttendanceRecord,
  LeaveRequest,
  PayrollRecord,
  PerformanceReview,
  StaffDocument,
  BonusRecord,
  StaffActivityLog,
  BoardingPet,
  FeedingScheduleItem,
  MedicationScheduleItem,
  WalkingScheduleItem,
  HealthCheck,
  DailyPhoto,
  CareNote,
  GroomingAppt,
  GroomingServiceItem,
  GroomingProduct,
  GroomingPhoto,
  Vaccination,
  Prescription,
  PrescriptionItem,
  Surgery,
  StaffAssignment,
  EquipmentItem,
  AnesthesiaVital,
  RecoveryVital,
  LabTest,
  LabResultParameter,
  SampleTrackingEntry,
  LabImage,
  Supplier,
  Purchase,
  PurchaseItem,
  PharmacySale,
  SaleItem,
  Batch,
  Warehouse,
  InventoryItem,
  TransferItem,
  StockTransfer,
  StockAdjustment,
  Campaign,
  Segment,
  SegmentRule,
  SegmentRuleField,
  SiteMessage,
  SiteReview,
  Subscriber,
  MessageAttachment,
  XrayImage,
  XrayStudy,
  DB,
};

export const today = todayISO;
export { newId };

type CollectionType<C extends Collection> = ApiCollectionType<C>;

const emptyDB: DB = {
  owners: [],
  pets: [],
  appointments: [],
  medRecords: [],
  medStock: [],
  invoices: [],
  expenses: [],
  staff: [],
  boarding: [],
  grooming: [],
  vaccinations: [],
  prescriptions: [],
  surgeries: [],
  labTests: [],
  suppliers: [],
  purchases: [],
  pharmacySales: [],
  warehouses: [],
  inventoryItems: [],
  stockTransfers: [],
  stockAdjustments: [],
  campaigns: [],
  segments: [],
  messages: [],
  siteReviews: [],
  subscribers: [],
  reports: [],
  certificates: [],
  xrays: [],
};

/* ─────────────────────────────────────────────────────────
   Branch Logic & Helpers
   ───────────────────────────────────────────────────────── */

const ACTIVE_BRANCH_KEY = 'petcare-branch-view';
const BRANCH_SWITCH_EVENT = 'branch-switch';

export function getActiveBranchView(): string {
  if (typeof window === 'undefined') return 'All branches';
  try {
    return localStorage.getItem(ACTIVE_BRANCH_KEY) || 'All branches';
  } catch {
    return 'All branches';
  }
}

export function setActiveBranchView(branch: string | null): void {
  const val = branch && branch.trim() ? branch : 'All branches';
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(ACTIVE_BRANCH_KEY, val);
      window.dispatchEvent(new CustomEvent(BRANCH_SWITCH_EVENT, { detail: val }));
    } catch {
      // ignore
    }
  }
}

export function useBranchView(): [string, (branch: string) => void] {
  const [activeBranch, setActive] = useState<string>(getActiveBranchView);

  useEffect(() => {
    setActive(getActiveBranchView());
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) {
        setActive(detail);
      }
    };
    window.addEventListener(BRANCH_SWITCH_EVENT, handler);
    return () => window.removeEventListener(BRANCH_SWITCH_EVENT, handler);
  }, []);

  const changeBranch = useCallback((next: string) => {
    setActiveBranchView(next);
    setActive(next);
  }, []);

  return [activeBranch, changeBranch];
}

export function filterDBByBranch(db: DB | null, branch: string | null): DB | null {
  if (!db) return null;
  if (!branch || branch === 'All branches') return db;

  const staffAtBranch = db.staff.filter((s) => s.branch === branch);
  const staffNames = staffAtBranch.map((s) => s.name);
  const vetNames = staffAtBranch
    .filter((s) => ['Veterinarian', 'Doctor', 'Specialist', 'Surgeon'].includes(s.role))
    .map((s) => s.name);

  const appointments = db.appointments.filter(
    (a) =>
      vetNames.includes(a.vet) ||
      staffNames.includes(a.vet) ||
      (a as unknown as { branch?: string }).branch === branch,
  );
  const apptOwnerIds = appointments.map((a) => a.ownerId);

  const medRecords = db.medRecords.filter(
    (m) => vetNames.includes(m.vet) || (m as unknown as { branch?: string }).branch === branch,
  );

  const warehouses = db.warehouses.filter((w) => w.branch === branch);
  const warehouseIds = warehouses.map((w) => w.id);

  const stockTransfers = db.stockTransfers.filter(
    (t) => warehouseIds.includes(t.fromWarehouseId) || warehouseIds.includes(t.toWarehouseId),
  );

  const grooming = db.grooming.filter(
    (g) =>
      staffNames.some((n) => n.startsWith(g.groomer.split(' ')[0])) ||
      (g as unknown as { branch?: string }).branch === branch,
  );

  const boarding = db.boarding.filter(
    (b) =>
      staffNames.some((n) => n.startsWith(b.owner.split(' ')[0])) ||
      (b.vetOnCall && vetNames.includes(b.vetOnCall)) ||
      (b as unknown as { branch?: string }).branch === branch,
  );

  const surgeries = db.surgeries.filter(
    (s) =>
      s.staff.some((st) => vetNames.includes(st.staffName) || staffNames.includes(st.staffName)) ||
      (s as unknown as { branch?: string }).branch === branch,
  );

  const labTests = db.labTests.filter(
    (l) => vetNames.includes(l.requestedBy) || (l as unknown as { branch?: string }).branch === branch,
  );
  const vaccinations = db.vaccinations.filter(
    (v) => vetNames.includes(v.vet) || (v as unknown as { branch?: string }).branch === branch,
  );
  const prescriptions = db.prescriptions.filter(
    (p) => vetNames.includes(p.vet) || (p as unknown as { branch?: string }).branch === branch,
  );
  const xrays = (db.xrays || []).filter(
    (x) =>
      vetNames.includes(x.orderedBy) ||
      vetNames.includes(x.radiologist) ||
      x.branch === branch,
  );

  const invoices = db.invoices.filter(
    (i) =>
      apptOwnerIds.includes(i.ownerId) ||
      (i as unknown as { branch?: string }).branch === branch ||
      appointments.some((a) => a.petId === i.petId),
  );

  return {
    ...db,
    staff: staffAtBranch,
    appointments,
    medRecords,
    warehouses,
    stockTransfers,
    grooming,
    boarding,
    surgeries,
    labTests,
    vaccinations,
    prescriptions,
    xrays,
    invoices,
  };
}

let latestSharedDb: DB | null = null;
const dbListeners = new Set<(next: DB) => void>();

function commitSharedDb(updater: (prev: DB) => DB): DB {
  const next = updater(latestSharedDb ?? emptyDB);
  latestSharedDb = next;
  dbListeners.forEach((listener) => listener(next));
  return next;
}

export function useDB() {
  const [rawDb, setRawDb] = useState<DB | null>(() => latestSharedDb);
  const [error, setError] = useState<string | null>(null);
  const [activeBranch, setActiveBranch] = useBranchView();

  useEffect(() => {
    dbListeners.add(setRawDb);
    let mounted = true;
    fetchDB()
      .then((data) => {
        if (mounted) commitSharedDb(() => data);
      })
      .catch((err) => {
        if (mounted) {
          setError(err.message);
          commitSharedDb((prev) => prev || emptyDB);
        }
      });
    return () => {
      mounted = false;
      dbListeners.delete(setRawDb);
    };
  }, []);

  const create = useCallback(
    async <C extends Collection>(
      collection: C,
      item: CollectionType<C>,
    ): Promise<CollectionType<C>> => {
      commitSharedDb((prev) => ({
        ...prev,
        [collection]: [...prev[collection], item],
      }));
      try {
        const created = await createItem(collection, item);
        commitSharedDb((prev) => ({
          ...prev,
          [collection]: prev[collection].map((i) =>
            i.id === item.id ? { ...created, id: created.id } : i,
          ),
        }));
        return created;
      } catch (err) {
        commitSharedDb((prev) => ({
          ...prev,
          [collection]: prev[collection].filter((i) => i.id !== item.id),
        }));
        setError((err as Error).message);
        throw err;
      }
    },
    [],
  );

  const update = useCallback(
    async <C extends Collection>(
      collection: C,
      id: string,
      patch: Partial<CollectionType<C>>,
    ): Promise<void> => {
      let previous: CollectionType<C> | undefined;
      commitSharedDb((base) => {
        previous = base[collection].find((i) => i.id === id) as CollectionType<C> | undefined;
        return {
          ...base,
          [collection]: base[collection].map((i) => (i.id === id ? { ...i, ...patch } : i)),
        };
      });
      try {
        await updateItem(collection, id, patch);
      } catch (err) {
        if (previous) {
          const restored = previous;
          commitSharedDb((prev) => ({
            ...prev,
            [collection]: prev[collection].map((i) => (i.id === id ? restored : i)),
          }));
        }
        setError((err as Error).message);
        throw err;
      }
    },
    [],
  );

  const remove = useCallback(
    async (collection: Collection, id: string): Promise<void> => {
      let removed: { item: DB[Collection][number]; index: number } | undefined;
      commitSharedDb((base) => {
        const index = base[collection].findIndex((i) => i.id === id);
        if (index >= 0) removed = { item: base[collection][index], index };
        return {
          ...base,
          [collection]: base[collection].filter((i) => i.id !== id),
        };
      });
      try {
        await deleteItem(collection, id);
      } catch (err) {
        if (removed) {
          const { item, index } = removed;
          commitSharedDb((base) => {
            const list = [...base[collection]] as DB[Collection];
            (list as unknown[]).splice(index, 0, item);
            return { ...base, [collection]: list };
          });
        }
        setError((err as Error).message);
        throw err;
      }
    },
    [],
  );

  const refresh = useCallback(async () => {
    try {
      const data = await fetchDB();
      commitSharedDb(() => data);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  // Filter automatically by active branch!
  const db = useMemo(() => {
    if (!rawDb) return null;
    return filterDBByBranch(rawDb, activeBranch);
  }, [rawDb, activeBranch]);

  return {
    db,
    rawDb,
    activeBranch,
    setActiveBranch,
    error,
    create,
    update,
    remove,
    refresh,
  };
}

export function useBranchDB() {
  return useDB();
}


