const DEFAULT_BOOKING_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00',
  '16:00', '16:30', '17:00', '17:30', '18:00',
];

function normalizeSlug(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function sanitizeSlotTimes(slots) {
  if (!Array.isArray(slots)) return [...DEFAULT_BOOKING_SLOTS];
  const valid = new Set();
  for (const s of slots) {
    const str = String(s || '').trim();
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(str)) {
      valid.add(str);
    }
  }
  return Array.from(valid).sort();
}

function sanitizeBookingConfig(raw, fallbackExisting) {
  if (!raw || typeof raw !== 'object') {
    const existingSlots = Array.isArray(fallbackExisting?.slotTimes) && fallbackExisting.slotTimes.length > 0
      ? sanitizeSlotTimes(fallbackExisting.slotTimes)
      : [...DEFAULT_BOOKING_SLOTS];
    return {
      enabled: fallbackExisting?.enabled !== false,
      slotTimes: existingSlots,
    };
  }
  const enabled = raw.enabled !== undefined ? Boolean(raw.enabled) : fallbackExisting?.enabled !== false;
  const slotTimes = Array.isArray(raw.slotTimes)
    ? sanitizeSlotTimes(raw.slotTimes)
    : sanitizeSlotTimes(fallbackExisting?.slotTimes);
  return { enabled, slotTimes };
}

async function resolveHospitalBySlug(HospitalModel, rawSlug) {
  const clean = normalizeSlug(rawSlug);
  if (!clean) return null;

  const direct = await HospitalModel.findOne({ slug: clean });
  if (direct) return direct;

  const all = await HospitalModel.find();
  return (
    all.find((h) => normalizeSlug(h.slug || h.name) === clean || normalizeSlug(h.name) === clean) || null
  );
}

module.exports = {
  DEFAULT_BOOKING_SLOTS,
  normalizeSlug,
  sanitizeSlotTimes,
  sanitizeBookingConfig,
  resolveHospitalBySlug,
};
