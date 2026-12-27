const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { authRequired, patientAuthRequired } = require('../middleware/authMiddleware');
const Owner = require('../models/Owner');
const Pet = require('../models/Pet');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const LabTest = require('../models/LabTest');
const DiagnosticReport = require('../models/DiagnosticReport');
const Certificate = require('../models/Certificate');
const XrayStudy = require('../models/XrayStudy');
const Staff = require('../models/Staff');
const Config = require('../models/Config');
const { sanitizeBookingConfig } = require('../utils/hospitalSlug');
const { serializeHospitalForClient, serializePatientUser } = require('../controllers/authController');

const router = express.Router();
router.use(authRequired, patientAuthRequired);

const mapId = (doc) => {
  if (!doc) return doc;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (obj._id) obj.id = obj._id.toString();
  return obj;
};

async function getClinicClock(hospitalId) {
  let timeZone = 'Asia/Kolkata';
  try {
    const cfg = await Config.findOne({ hospitalId, key: 'clinic-settings' }).lean();
    if (cfg?.data?.timezone) timeZone = cfg.data.timezone;
  } catch {
    // fallback to Asia/Kolkata
  }
  try {
    const now = new Date();
    const todayStr = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    const nowHHMM = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
    return { todayStr, nowHHMM, timeZone };
  } catch {
    const now = new Date();
    return {
      todayStr: now.toISOString().slice(0, 10),
      nowHHMM: now.toTimeString().slice(0, 5),
      timeZone: 'UTC',
    };
  }
}

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const { id: ownerId, hospitalId, owner, hospital } = req.patient;
    const pets = await Pet.find({ hospitalId, ownerId }).sort({ createdAt: -1 }).lean();
    const petIds = pets.map((p) => p._id.toString());

    const scopeQuery = {
      hospitalId,
      $or: [{ ownerId }, ...(petIds.length > 0 ? [{ petId: { $in: petIds } }] : [])],
    };

    const [appointments, prescriptions, labTests, reports, certificates, xrays, doctors, clock] = await Promise.all([
      Appointment.find(scopeQuery).sort({ date: -1, time: -1 }).lean(),
      Prescription.find(scopeQuery).sort({ date: -1 }).lean(),
      LabTest.find(scopeQuery).sort({ dateOrdered: -1 }).lean(),
      DiagnosticReport.find(scopeQuery, { pdfData: 0 }).sort({ createdAt: -1 }).lean(),
      Certificate.find(scopeQuery, { pdfData: 0 }).sort({ certificateDate: -1 }).lean(),
      XrayStudy.find(scopeQuery, { pdfData: 0 }).sort({ studyDate: -1, createdAt: -1 }).lean(),
      Staff.find({
        hospitalId,
        status: 'Active',
        role: { $in: ['Veterinarian', 'Doctor', 'Specialist', 'Surgeon'] },
      })
        .select('name role branch')
        .lean(),
      getClinicClock(hospitalId),
    ]);

    res.json({
      owner: serializePatientUser(owner),
      hospital: serializeHospitalForClient(hospital),
      bookingConfig: sanitizeBookingConfig(hospital.bookingConfig),
      today: clock.todayStr,
      nowHHMM: clock.nowHHMM,
      pets: pets.map(mapId),
      appointments: appointments.map(mapId),
      prescriptions: prescriptions.map(mapId),
      labTests: labTests.map(mapId),
      reports: reports.map(mapId),
      certificates: certificates.map(mapId),
      xrays: xrays.map(mapId),
      doctors: doctors.map(mapId),
    });
  }),
);

router.post(
  '/pets',
  asyncHandler(async (req, res) => {
    const { id: ownerId, hospitalId, hospital, owner } = req.patient;
    const body = req.body || {};
    const name = String(body.name || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Pet / Patient name is required.' });
    }
    const isHuman = hospital.clinicType === 'human';
    const wt = Number(body.weightKg);
    const validWt = Number.isFinite(wt) && wt > 0 ? wt : 0;
    const { todayStr } = await getClinicClock(hospitalId);

    const created = await Pet.create({
      hospitalId,
      ownerId,
      name,
      species: isHuman ? 'Human' : String(body.species || 'Dog').trim(),
      breed: isHuman ? '' : String(body.breed || '').trim(),
      gender: ['Male', 'Female', 'Other', 'Unknown'].includes(body.gender) ? body.gender : 'Unknown',
      color: String(body.color || '').trim(),
      birthDate: String(body.birthDate || '').trim(),
      weightKg: validWt,
      heightCm: Number(body.heightCm) || 0,
      bloodGroup: String(body.bloodGroup || '').trim(),
      sterilized: isHuman ? false : Boolean(body.sterilized),
      allergies: String(body.allergies || '').trim(),
      conditions: String(body.conditions || '').trim(),
      chronicDiseases: String(body.chronicDiseases || body.conditions || '').trim(),
      dietType: String(body.dietType || 'Standard').trim(),
      microchipNumber: String(body.microchipNumber || '').trim(),
      emergencyContactName: String(owner.emergencyContacts?.[0]?.name || '').trim(),
      emergencyContactPhone: String(owner.emergencyContacts?.[0]?.phone || '').trim(),
      notes: String(body.notes || '').trim(),
      weightHistory: validWt > 0 ? [{ date: todayStr, weightKg: validWt }] : [],
      createdAt: todayStr,
    });

    res.status(201).json(mapId(created));
  }),
);

router.put(
  '/pets/:id',
  asyncHandler(async (req, res) => {
    const { id: ownerId, hospitalId, hospital } = req.patient;
    const pet = await Pet.findOne({ _id: req.params.id, hospitalId, ownerId });
    if (!pet) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Pet record not found.' });
    }
    const body = req.body || {};
    const isHuman = hospital.clinicType === 'human';

    if (body.name !== undefined && String(body.name).trim()) pet.name = String(body.name).trim();
    if (!isHuman && body.species !== undefined) pet.species = String(body.species).trim();
    if (!isHuman && body.breed !== undefined) pet.breed = String(body.breed).trim();
    if (['Male', 'Female', 'Other', 'Unknown'].includes(body.gender)) pet.gender = body.gender;
    if (body.color !== undefined) pet.color = String(body.color || '').trim();
    if (body.birthDate !== undefined) pet.birthDate = String(body.birthDate || '').trim();
    if (body.allergies !== undefined) pet.allergies = String(body.allergies || '').trim();
    if (body.conditions !== undefined) {
      pet.conditions = String(body.conditions || '').trim();
      pet.chronicDiseases = String(body.conditions || '').trim();
    }
    if (body.dietType !== undefined) pet.dietType = String(body.dietType || 'Standard').trim();
    if (body.microchipNumber !== undefined) pet.microchipNumber = String(body.microchipNumber || '').trim();
    if (!isHuman && body.sterilized !== undefined) pet.sterilized = Boolean(body.sterilized);
    if (body.notes !== undefined) pet.notes = String(body.notes || '').trim();

    if (body.weightKg !== undefined) {
      const wt = Number(body.weightKg);
      if (Number.isFinite(wt) && wt >= 0) {
        pet.weightKg = wt;
        if (wt > 0) {
          const { todayStr } = await getClinicClock(hospitalId);
          const list = Array.isArray(pet.weightHistory) ? [...pet.weightHistory] : [];
          const existingToday = list.find((w) => w.date === todayStr);
          if (existingToday) existingToday.weightKg = wt;
          else list.push({ date: todayStr, weightKg: wt });
          pet.weightHistory = list;
        }
      }
    }

    await pet.save();
    res.json(mapId(pet));
  }),
);

router.get(
  '/slots',
  asyncHandler(async (req, res) => {
    const { hospitalId, hospital } = req.patient;
    const { todayStr, nowHHMM } = await getClinicClock(hospitalId);
    const date = String(req.query.date || todayStr).trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'INVALID_DATE', message: 'Date must be in YYYY-MM-DD format.' });
    }
    if (date < todayStr) {
      return res.status(400).json({ error: 'PAST_DATE', message: 'Cannot view or book past dates.' });
    }

    const bookingConfig = sanitizeBookingConfig(hospital.bookingConfig);
    const bookedAppts = await Appointment.find({
      hospitalId,
      date,
      status: { $nin: ['Cancelled', 'No-show'] },
    })
      .select('time')
      .lean();
    const bookedSet = new Set(bookedAppts.map((a) => String(a.time || '').trim()));

    const slots = bookingConfig.slotTimes.map((time) => {
      if (bookedSet.has(time)) {
        return { time, status: 'booked' };
      }
      if (date === todayStr && time <= nowHHMM) {
        return { time, status: 'past' };
      }
      return { time, status: 'available' };
    });

    res.json({
      date,
      today: todayStr,
      nowHHMM,
      enabled: bookingConfig.enabled,
      slots,
    });
  }),
);

router.post(
  '/appointments',
  asyncHandler(async (req, res) => {
    const { id: ownerId, hospitalId, hospital } = req.patient;
    const bookingConfig = sanitizeBookingConfig(hospital.bookingConfig);
    if (!bookingConfig.enabled) {
      return res.status(403).json({
        error: 'BOOKING_DISABLED',
        message: 'Online appointment booking is currently disabled for this clinic.',
      });
    }

    const { petId, date, time, service, vet, reason, notes } = req.body || {};
    const { todayStr, nowHHMM } = await getClinicClock(hospitalId);

    if (!petId) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Please select a pet / patient.' });
    }
    const pet = await Pet.findOne({ _id: petId, hospitalId, ownerId }).lean();
    if (!pet) {
      return res.status(404).json({ error: 'PET_NOT_FOUND', message: 'Selected pet does not belong to your account.' });
    }

    const cleanDate = String(date || '').trim();
    const cleanTime = String(time || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || cleanDate < todayStr) {
      return res.status(400).json({ error: 'PAST_DATE', message: 'Appointments can only be booked for today or a future date.' });
    }
    if (!bookingConfig.slotTimes.includes(cleanTime)) {
      return res.status(400).json({ error: 'INVALID_SLOT', message: 'Selected slot time is not configured by the clinic.' });
    }
    if (cleanDate === todayStr && cleanTime <= nowHHMM) {
      return res.status(400).json({ error: 'PAST_TIME', message: 'This time slot has already passed for today.' });
    }

    const slotTaken = await Appointment.exists({
      hospitalId,
      date: cleanDate,
      time: cleanTime,
      status: { $nin: ['Cancelled', 'No-show'] },
    });
    if (slotTaken) {
      return res.status(409).json({ error: 'SLOT_BOOKED', message: 'That time slot was just booked. Please select another open slot.' });
    }

    const created = await Appointment.create({
      hospitalId,
      petId: pet._id.toString(),
      ownerId,
      vet: String(vet || '').trim(),
      service: String(service || 'General Consultation').trim(),
      date: cleanDate,
      time: cleanTime,
      durationMin: 30,
      status: 'Scheduled',
      reason: String(reason || '').trim(),
      bookingType: 'Online',
      notes: String(notes || '').trim(),
    });

    res.status(201).json(mapId(created));
  }),
);

router.patch(
  '/appointments/:id/cancel',
  asyncHandler(async (req, res) => {
    const { id: ownerId, hospitalId } = req.patient;
    const appt = await Appointment.findOne({ _id: req.params.id, hospitalId, ownerId });
    if (!appt) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Appointment not found.' });
    }
    if (appt.status !== 'Scheduled') {
      return res.status(400).json({ error: 'CANNOT_CANCEL', message: 'Only scheduled appointments can be cancelled online.' });
    }
    appt.status = 'Cancelled';
    await appt.save();
    res.json(mapId(appt));
  }),
);

router.get(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const { id: ownerId, hospitalId } = req.patient;
    const pets = await Pet.find({ hospitalId, ownerId }).select('_id').lean();
    const petIds = pets.map((p) => p._id.toString());
    const doc = await DiagnosticReport.findOne({
      _id: req.params.id,
      hospitalId,
      $or: [{ ownerId }, ...(petIds.length > 0 ? [{ petId: { $in: petIds } }] : [])],
    }).lean();
    if (!doc) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Report not found.' });
    }
    res.json(mapId(doc));
  }),
);

router.get(
  '/xrays/:id',
  asyncHandler(async (req, res) => {
    const { id: ownerId, hospitalId } = req.patient;
    const pets = await Pet.find({ hospitalId, ownerId }).select('_id').lean();
    const petIds = pets.map((p) => p._id.toString());
    const doc = await XrayStudy.findOne({
      _id: req.params.id,
      hospitalId,
      $or: [{ ownerId }, ...(petIds.length > 0 ? [{ petId: { $in: petIds } }] : [])],
    }).lean();
    if (!doc) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'X-Ray study not found.' });
    }
    res.json(mapId(doc));
  }),
);

router.get(
  '/certificates/:id',
  asyncHandler(async (req, res) => {
    const { id: ownerId, hospitalId } = req.patient;
    const pets = await Pet.find({ hospitalId, ownerId }).select('_id').lean();
    const petIds = pets.map((p) => p._id.toString());
    const [doc, letterheadCfg] = await Promise.all([
      Certificate.findOne({
        _id: req.params.id,
        hospitalId,
        $or: [{ ownerId }, ...(petIds.length > 0 ? [{ petId: { $in: petIds } }] : [])],
      }).lean(),
      Config.findOne({ hospitalId, key: 'certificate-letterhead' }).lean(),
    ]);
    if (!doc) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Certificate not found.' });
    }
    res.json({ ...mapId(doc), letterhead: letterheadCfg?.data || null });
  }),
);

module.exports = router;
