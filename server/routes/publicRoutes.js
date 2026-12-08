const express = require('express');
const bcrypt = require('bcryptjs');
const asyncHandler = require('../middleware/asyncHandler');
const Hospital = require('../models/Hospital');
const Owner = require('../models/Owner');
const Pet = require('../models/Pet');
const { resolveHospitalBySlug, normalizeSlug, sanitizeBookingConfig } = require('../utils/hospitalSlug');
const {
  signPatientToken,
  serializePatientUser,
  serializeHospitalForClient,
} = require('../controllers/authController');

const router = express.Router();

/**
 * Public lookup for clinic signup link (/:hospitalSlug/signup).
 * Intentionally omits clinic name and clinic logo so the signup screen shows only Crelosia branding.
 */
router.get(
  '/hospitals/:slug',
  asyncHandler(async (req, res) => {
    const hospital = await resolveHospitalBySlug(Hospital, req.params.slug);
    if (!hospital || hospital.status === 'Suspended') {
      return res.status(404).json({
        error: 'HOSPITAL_NOT_FOUND',
        message: 'Signup link is invalid or currently unavailable.',
      });
    }
    if (hospital.features?.patientSignup === false) {
      return res.status(403).json({
        error: 'SIGNUP_DISABLED',
        message: 'Patient self-registration is currently disabled for this clinic.',
      });
    }
    const bookingConfig = sanitizeBookingConfig(hospital.bookingConfig);
    res.json({
      ok: true,
      slug: hospital.slug || normalizeSlug(hospital.name),
      clinicType: hospital.clinicType || 'veterinary',
      onlineBookingEnabled: bookingConfig.enabled,
    });
  }),
);

/**
 * Public Patient / Pet Owner self-registration bound strictly to the resolved hospitalId.
 */
router.post(
  '/signup/:slug',
  asyncHandler(async (req, res) => {
    const hospital = await resolveHospitalBySlug(Hospital, req.params.slug);
    if (!hospital || hospital.status === 'Suspended') {
      return res.status(404).json({
        error: 'HOSPITAL_NOT_FOUND',
        message: 'Signup link is invalid or currently unavailable.',
      });
    }
    if (hospital.features?.patientSignup === false) {
      return res.status(403).json({
        error: 'SIGNUP_DISABLED',
        message: 'Patient self-registration is currently disabled for this clinic.',
      });
    }
    if (hospital.features?.patientSignup === false) {
      return res.status(403).json({
        error: 'SIGNUP_DISABLED',
        message: 'Patient self-registration is currently disabled for this clinic.',
      });
    }

    const hospitalId = hospital._id.toString();
    const {
      name,
      phone,
      email,
      password,
      address,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelation,
      pets,
    } = req.body || {};

    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanName || !cleanPhone || !cleanEmail) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Full name, phone number, and email are required.',
      });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({
        error: 'WEAK_PASSWORD',
        message: 'Password must be at least 6 characters.',
      });
    }

    const petList = Array.isArray(pets) ? pets.filter((p) => p && String(p.name || '').trim()) : [];
    if (petList.length === 0) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: hospital.clinicType === 'human'
          ? 'Please enter at least one patient profile.'
          : 'Please add at least one pet profile.',
      });
    }

    const duplicateEmail = await Owner.exists({
      hospitalId,
      email: cleanEmail,
      password: { $exists: true, $ne: '' },
    });
    if (duplicateEmail) {
      return res.status(409).json({
        error: 'EMAIL_EXISTS',
        message: 'An account with this email already exists for this clinic. Please sign in.',
      });
    }

    const existingOwnerCount = await Owner.countDocuments({ hospitalId });
    const customerId = `PAT-${String(existingOwnerCount + 1).padStart(4, '0')}`;
    const hashedPassword = await bcrypt.hash(String(password), 10);
    const todayStr = new Date().toISOString().slice(0, 10);

    const emergencyContacts =
      emergencyContactName || emergencyContactPhone
        ? [
            {
              id: `ec-${Date.now().toString(36)}`,
              name: String(emergencyContactName || '').trim(),
              relationship: String(emergencyContactRelation || '').trim(),
              phone: String(emergencyContactPhone || '').trim(),
            },
          ]
        : [];

    const ownerDoc = await Owner.create({
      hospitalId,
      customerId,
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      password: hashedPassword,
      portalEnabled: true,
      lastLogin: new Date(),
      address: String(address || '').trim(),
      emergencyContacts,
      membershipPlan: 'None',
      membershipSince: todayStr,
      createdAt: todayStr,
    });

    const ownerId = ownerDoc._id.toString();
    const isHuman = hospital.clinicType === 'human';

    const petPayloads = petList.map((p) => {
      const wt = Number(p.weightKg);
      const validWt = Number.isFinite(wt) && wt > 0 ? wt : 0;
      const gender = ['Male', 'Female', 'Other', 'Unknown'].includes(p.gender) ? p.gender : 'Unknown';
      return {
        hospitalId,
        ownerId,
        name: String(p.name).trim(),
        species: isHuman ? 'Human' : String(p.species || 'Dog').trim(),
        breed: isHuman ? '' : String(p.breed || '').trim(),
        gender,
        color: String(p.color || '').trim(),
        birthDate: String(p.birthDate || '').trim(),
        weightKg: validWt,
        heightCm: Number(p.heightCm) || 0,
        bloodGroup: String(p.bloodGroup || '').trim(),
        sterilized: isHuman ? false : Boolean(p.sterilized),
        allergies: String(p.allergies || '').trim(),
        conditions: String(p.conditions || '').trim(),
        chronicDiseases: String(p.chronicDiseases || p.conditions || '').trim(),
        dietType: String(p.dietType || 'Standard').trim(),
        microchipNumber: String(p.microchipNumber || '').trim(),
        emergencyContactName: String(emergencyContactName || '').trim(),
        emergencyContactPhone: String(emergencyContactPhone || '').trim(),
        emergencyContactRelation: String(emergencyContactRelation || '').trim(),
        notes: String(p.notes || '').trim(),
        weightHistory: validWt > 0 ? [{ date: todayStr, weightKg: validWt }] : [],
        createdAt: todayStr,
      };
    });

    await Pet.insertMany(petPayloads);

    const token = signPatientToken(ownerDoc);
    res.status(201).json({
      token,
      user: serializePatientUser(ownerDoc),
      hospital: serializeHospitalForClient(hospital),
    });
  }),
);

module.exports = router;
