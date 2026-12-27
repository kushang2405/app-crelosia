const express = require('express');
const bcrypt = require('bcryptjs');
const asyncHandler = require('../middleware/asyncHandler');
const { authRequired, requireRootSuperAdmin } = require('../middleware/authMiddleware');
const { TENANT_MODELS } = require('../services/superAdmin');
const Hospital = require('../models/Hospital');
const { normalizeSlug, sanitizeBookingConfig } = require('../utils/hospitalSlug');
const Staff = require('../models/Staff');
const Owner = require('../models/Owner');
const Pet = require('../models/Pet');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const Invoice = require('../models/Invoice');
const DiagnosticReport = require('../models/DiagnosticReport');
const Certificate = require('../models/Certificate');
const WhatsappLog = require('../models/WhatsappLog');
const Config = require('../models/Config');

const router = express.Router();
router.use(authRequired, requireRootSuperAdmin);

const ALLOWED_THEMES = ['light', 'dark', 'plum', 'coral'];

function parseOptionalCoord(val) {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function parseRadiusMeters(val, fallback = 300) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 10) return fallback;
  return Math.round(num);
}

function computeAccessPeriod(startDateRaw, durationYearsRaw) {
  const startDate = String(startDateRaw || '').trim();
  const yearsNum = Number(durationYearsRaw);
  const years = Number.isFinite(yearsNum) && yearsNum > 0 ? yearsNum : 1;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return { accessStartDate: '', accessDurationYears: years, accessEndDate: '' };
  }
  const [y, m, d] = startDate.split('-').map(Number);
  const wholeYears = Math.floor(years);
  const extraDays = Math.round((years - wholeYears) * 365);
  const end = new Date(Date.UTC(y + wholeYears, m - 1, d + extraDays));
  // Handle Feb 29 -> non-leap year rollover cleanly
  if (extraDays === 0 && m === 2 && d === 29 && end.getUTCMonth() !== 1) {
    end.setUTCMonth(1, 28);
  }
  const accessEndDate = end.toISOString().slice(0, 10);
  return { accessStartDate: startDate, accessDurationYears: years, accessEndDate };
}

function sanitizeBranches(rawBranches, branchEnabled, branchLimit, fallbackHospital) {
  const limit = Math.max(1, Number(branchLimit || 1));
  if (!Array.isArray(rawBranches) || rawBranches.length === 0) {
    return [
      {
        id: 'branch-1',
        name: fallbackHospital.mainBranchName || `${fallbackHospital.name} Main`,
        phone: fallbackHospital.phone || '',
        email: fallbackHospital.email || '',
        address: fallbackHospital.address || '',
        latitude: parseOptionalCoord(fallbackHospital.latitude),
        longitude: parseOptionalCoord(fallbackHospital.longitude),
        status: 'Active',
      },
    ];
  }
  const cleaned = rawBranches
    .filter((b) => b && String(b.name || '').trim())
    .map((b, idx) => ({
      id: String(b.id || `branch-${idx + 1}`),
      name: String(b.name).trim(),
      phone: String(b.phone || '').trim(),
      email: String(b.email || '').trim(),
      address: String(b.address || '').trim(),
      latitude: parseOptionalCoord(b.latitude),
      longitude: parseOptionalCoord(b.longitude),
      status: b.status === 'Inactive' ? 'Inactive' : 'Active',
    }));

  if (branchEnabled === false) {
    return cleaned.slice(0, 1);
  }
  return cleaned.slice(0, limit);
}

function normalizeFeaturesAndPages(rawFeatures, rawAllowedPages, clinicType) {
  const features = {
    whatsapp: rawFeatures?.whatsapp !== false,
    certificates: rawFeatures?.certificates !== false,
    reports: rawFeatures?.reports !== false,
    patientSignup: rawFeatures?.patientSignup !== false,
    visitFiles: rawFeatures?.visitFiles !== false,
    xrayImaging: rawFeatures?.xrayImaging !== false,
  };
  const defaults = {
    ...Hospital.DEFAULT_ALLOWED_PAGES,
    ...(clinicType === 'human' ? { grooming: false, boarding: false } : {}),
  };
  const allowedPages = {
    ...defaults,
    ...(rawAllowedPages || {}),
    whatsapp: rawAllowedPages?.whatsapp !== undefined ? Boolean(rawAllowedPages.whatsapp) : features.whatsapp,
    certificates: rawAllowedPages?.certificates !== undefined ? Boolean(rawAllowedPages.certificates) : features.certificates,
    reports: rawAllowedPages?.reports !== undefined ? Boolean(rawAllowedPages.reports) : features.reports,
    radiology: rawAllowedPages?.radiology !== undefined ? Boolean(rawAllowedPages.radiology) : features.xrayImaging,
  };
  return { features, allowedPages };
}

function sanitizeWhatsappConfig(raw) {
  const cfg = raw || {};
  return {
    accessToken: String(cfg.accessToken || '').trim(),
    phoneNumberId: String(cfg.phoneNumberId || '').trim(),
    businessAccountId: String(cfg.businessAccountId || '').trim(),
    appSecret: String(cfg.appSecret || '').trim(),
    verifyToken: String(cfg.verifyToken || '').trim() || 'crelosia-whatsapp-verify',
    defaultCountryCode: String(cfg.defaultCountryCode || '91').trim() || '91',
    reminderTemplateName: String(cfg.reminderTemplateName || 'appointment_reminder_24h').trim() || 'appointment_reminder_24h',
    vaccineTemplateName: String(cfg.vaccineTemplateName || 'vaccine_due_reminder').trim() || 'vaccine_due_reminder',
    groomingTemplateName: String(cfg.groomingTemplateName || 'grooming_pickup_ready').trim() || 'grooming_pickup_ready',
    prescriptionTemplateName: String(cfg.prescriptionTemplateName || 'crelosia_prescription').trim() || 'crelosia_prescription',
    reportTemplateName: String(cfg.reportTemplateName || 'pet_report').trim() || 'pet_report',
    certificateTemplateName: String(cfg.certificateTemplateName || 'pet_certificate').trim() || 'pet_certificate',
    templateLanguage: String(cfg.templateLanguage || 'en').trim() || 'en',
  };
}

function serializeHospitalAdminView(doc) {
  const h = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const slug = h.slug || normalizeSlug(h.name);
  return {
    ...h,
    id: h._id.toString(),
    slug,
    bookingConfig: sanitizeBookingConfig(h.bookingConfig),
    whatsappConfigured: Boolean(h.whatsappConfig?.accessToken && h.whatsappConfig?.phoneNumberId),
  };
}

router.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    const [
      hospitals,
      staffAgg,
      petAgg,
      ownerAgg,
      apptAgg,
      rxAgg,
      invoiceAgg,
      reportAgg,
      certAgg,
      waLogAgg,
    ] = await Promise.all([
      Hospital.find().sort({ createdAt: -1 }).lean(),
      Staff.aggregate([
        { $match: { hospitalId: { $nin: ['__platform__', '', null] } } },
        { $group: { _id: '$hospitalId', count: { $sum: 1 } } },
      ]),
      Pet.aggregate([{ $group: { _id: '$hospitalId', count: { $sum: 1 } } }]),
      Owner.aggregate([{ $group: { _id: '$hospitalId', count: { $sum: 1 } } }]),
      Appointment.aggregate([
        {
          $group: {
            _id: '$hospitalId',
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
            remindersSent: { $sum: { $cond: [{ $ne: ['$reminderSentAt', null] }, 1, 0] } },
          },
        },
      ]),
      Prescription.aggregate([{ $group: { _id: '$hospitalId', count: { $sum: 1 } } }]),
      Invoice.aggregate([
        {
          $group: {
            _id: '$hospitalId',
            count: { $sum: 1 },
            totalBilled: { $sum: { $ifNull: ['$total', 0] } },
            totalPaid: { $sum: { $ifNull: ['$amountPaid', 0] } },
          },
        },
      ]),
      DiagnosticReport.aggregate([{ $group: { _id: '$hospitalId', count: { $sum: 1 } } }]),
      Certificate.aggregate([{ $group: { _id: '$hospitalId', count: { $sum: 1 } } }]),
      WhatsappLog.aggregate([
        {
          $group: {
            _id: '$hospitalId',
            sent: { $sum: { $cond: [{ $eq: ['$event', 'sent'] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ['$event', 'failed'] }, 1, 0] } },
          },
        },
      ]),
    ]);

    const toMap = (arr, field = 'count') =>
      new Map(arr.map((r) => [String(r._id), field ? r[field] || 0 : r]));

    const staffMap = toMap(staffAgg);
    const petMap = toMap(petAgg);
    const ownerMap = toMap(ownerAgg);
    const apptMap = toMap(apptAgg, null);
    const rxMap = toMap(rxAgg);
    const invoiceMap = toMap(invoiceAgg, null);
    const reportMap = toMap(reportAgg);
    const certMap = toMap(certAgg);
    const waMap = toMap(waLogAgg, null);

    const perHospital = hospitals.map((h) => {
      const id = h._id.toString();
      const appts = apptMap.get(id) || { total: 0, completed: 0, remindersSent: 0 };
      const inv = invoiceMap.get(id) || { count: 0, totalBilled: 0, totalPaid: 0 };
      const wa = waMap.get(id) || { sent: 0, failed: 0 };
      return {
        id,
        name: h.name,
        clinicType: h.clinicType || 'veterinary',
        status: h.status || 'Active',
        isDefault: Boolean(h.isDefault),
        adminEmail: h.adminEmail || '',
        branchEnabled: h.branchEnabled !== false,
        branchLimit: h.branchLimit || 1,
        branchCount: Array.isArray(h.branches) ? h.branches.length : 0,
        whatsappConfigured: Boolean(h.whatsappConfig?.accessToken && h.whatsappConfig?.phoneNumberId),
        staffCount: staffMap.get(id) || 0,
        patientsCount: petMap.get(id) || 0,
        ownersCount: ownerMap.get(id) || 0,
        appointmentsCount: appts.total || 0,
        completedAppointments: appts.completed || 0,
        prescriptionsCount: rxMap.get(id) || 0,
        invoicesCount: inv.count || 0,
        totalRevenue: Math.round(inv.totalBilled || 0),
        collectedRevenue: Math.round(inv.totalPaid || 0),
        reportsCount: reportMap.get(id) || 0,
        certificatesCount: certMap.get(id) || 0,
        whatsappSent: (wa.sent || 0) + (appts.remindersSent || 0),
        whatsappFailed: wa.failed || 0,
        sellingPrice: Number(h.sellingPrice) || 0,
        createdAt: h.createdAt,
      };
    });

    const summary = {
      totalHospitals: perHospital.length,
      activeHospitals: perHospital.filter((h) => h.status === 'Active').length,
      suspendedHospitals: perHospital.filter((h) => h.status === 'Suspended').length,
      vetHospitals: perHospital.filter((h) => h.clinicType === 'veterinary').length,
      humanHospitals: perHospital.filter((h) => h.clinicType === 'human').length,
      totalStaff: perHospital.reduce((s, h) => s + h.staffCount, 0),
      totalPatients: perHospital.reduce((s, h) => s + h.patientsCount, 0),
      totalAppointments: perHospital.reduce((s, h) => s + h.appointmentsCount, 0),
      totalPrescriptions: perHospital.reduce((s, h) => s + h.prescriptionsCount, 0),
      totalRevenue: perHospital.reduce((s, h) => s + h.totalRevenue, 0),
      collectedRevenue: perHospital.reduce((s, h) => s + h.collectedRevenue, 0),
      totalReports: perHospital.reduce((s, h) => s + h.reportsCount, 0),
      totalCertificates: perHospital.reduce((s, h) => s + h.certificatesCount, 0),
      totalWhatsappSent: perHospital.reduce((s, h) => s + h.whatsappSent, 0),
    };

    res.json({ summary, hospitals: perHospital });
  }),
);

router.get(
  '/hospitals',
  asyncHandler(async (req, res) => {
    const hospitals = await Hospital.find().sort({ isDefault: -1, createdAt: -1 }).lean();
    res.json(hospitals.map(serializeHospitalAdminView));
  }),
);

router.post(
  '/hospitals',
  asyncHandler(async (req, res) => {
    const {
      name,
      slug,
      clinicType,
      address,
      latitude,
      longitude,
      attendanceRadiusMeters,
      phone,
      email,
      logoDataUrl,
      theme,
      primaryColor,
      branchEnabled,
      branchLimit,
      branches,
      features,
      allowedPages,
      whatsappConfig,
      bookingConfig,
      adminName,
      doctorQualification,
      adminEmail,
      password,
      accessStartDate,
      accessDurationYears,
      sellingPrice,
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Hospital name is required.' });
    }
    if (!adminEmail || !String(adminEmail).trim() || !password || String(password).length < 6) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Client admin email and password (min 6 characters) are required.',
      });
    }

    const normalizedEmail = String(adminEmail).trim().toLowerCase();
    const emailTaken = await Staff.exists({ email: normalizedEmail });
    if (emailTaken) {
      return res.status(409).json({ error: 'EMAIL_TAKEN', message: 'A staff or admin account with this email already exists.' });
    }

    const resolvedType = clinicType === 'human' ? 'human' : 'veterinary';
    const resolvedTheme = ALLOWED_THEMES.includes(theme) ? theme : 'light';
    const resolvedColor = /^#[0-9a-f]{3,8}$/i.test(String(primaryColor || '')) ? String(primaryColor) : '#4C1D95';
    const isBranchEnabled = branchEnabled !== false;
    const resolvedBranchLimit = isBranchEnabled ? Math.max(1, Number(branchLimit || 1)) : 1;
    const sanitizedBranches = sanitizeBranches(branches, isBranchEnabled, resolvedBranchLimit, {
      name: String(name).trim(),
      phone,
      email,
      address,
      latitude,
      longitude,
    });

    const { features: normFeatures, allowedPages: normPages } = normalizeFeaturesAndPages(
      features,
      allowedPages,
      resolvedType,
    );
    const sanitizedWa = sanitizeWhatsappConfig(whatsappConfig);
    const resolvedSlug = normalizeSlug(slug || name);
    const resolvedBooking = sanitizeBookingConfig(bookingConfig);
    const defaultStart = new Date().toISOString().slice(0, 10);
    const accessPeriod = computeAccessPeriod(accessStartDate || defaultStart, accessDurationYears || 1);

    const hospital = await Hospital.create({
      name: String(name).trim(),
      slug: resolvedSlug,
      clinicType: resolvedType,
      address: String(address || '').trim(),
      latitude: parseOptionalCoord(latitude),
      longitude: parseOptionalCoord(longitude),
      attendanceRadiusMeters: parseRadiusMeters(attendanceRadiusMeters, 300),
      accessStartDate: accessPeriod.accessStartDate,
      accessDurationYears: accessPeriod.accessDurationYears,
      accessEndDate: accessPeriod.accessEndDate,
      sellingPrice: Number.isFinite(Number(sellingPrice)) ? Math.max(0, Number(sellingPrice)) : 0,
      phone: String(phone || '').trim(),
      email: String(email || normalizedEmail).trim(),
      logoDataUrl: String(logoDataUrl || ''),
      theme: resolvedTheme,
      primaryColor: resolvedColor,
      status: 'Active',
      isDefault: false,
      branchEnabled: isBranchEnabled,
      branchLimit: resolvedBranchLimit,
      branches: sanitizedBranches,
      features: normFeatures,
      allowedPages: normPages,
      whatsappConfig: sanitizedWa,
      bookingConfig: resolvedBooking,
      adminName: String(adminName || name).trim(),
      doctorQualification: String(doctorQualification || '').trim(),
      adminEmail: normalizedEmail,
    });

    const hospitalId = hospital._id.toString();
    const defaultBranchName = sanitizedBranches[0]?.name || `${hospital.name} Main`;
    const hashedPassword = await bcrypt.hash(String(password), 10);

    const adminStaff = await Staff.create({
      hospitalId,
      name: String(adminName || `${hospital.name} Admin`).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: String(phone || '').trim(),
      role: 'Admin',
      status: 'Active',
      branch: defaultBranchName,
      branchAccess: sanitizedBranches.map((b) => b.name),
      hireDate: new Date().toISOString().slice(0, 10),
      department: resolvedType === 'human' ? 'Medical Administration' : 'Veterinary Administration',
      employmentType: 'Full-time',
    });

    hospital.adminStaffId = adminStaff._id.toString();
    await hospital.save();

    await Config.create([
      {
        hospitalId,
        key: 'clinic-settings',
        data: {
          clinicName: hospital.name,
          legalName: hospital.name,
          phone: hospital.phone,
          email: hospital.email,
          address: hospital.address,
          currency: 'INR',
          currencySymbol: '₹',
          clinicLogo: hospital.logoDataUrl || '',
          theme: hospital.theme,
          primaryColor: hospital.primaryColor,
          timezone: 'Asia/Kolkata',
          language: 'English',
        },
      },
      {
        hospitalId,
        key: 'certificate-letterhead',
        data: {
          clinicName: hospital.name,
          tagline:
            resolvedType === 'human'
              ? 'Compassionate & Trusted Medical Care'
              : 'Compassionate & Advanced Veterinary Healthcare',
          address: hospital.address,
          phone: hospital.phone,
          email: hospital.email,
          registrationNo: '',
          logoDataUrl: hospital.logoDataUrl || '',
          primaryColor: hospital.primaryColor,
          doctorName: hospital.adminName || '',
          doctorPosition: hospital.doctorQualification || '',
        },
      },
      {
        hospitalId,
        key: 'feature-toggles',
        data: normFeatures,
      },
    ]);

    res.status(201).json(serializeHospitalAdminView(hospital));
  }),
);

router.put(
  '/hospitals/:id',
  asyncHandler(async (req, res) => {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Hospital not found' });
    }

    const {
      name,
      slug,
      clinicType,
      address,
      latitude,
      longitude,
      attendanceRadiusMeters,
      phone,
      email,
      logoDataUrl,
      theme,
      primaryColor,
      status,
      branchEnabled,
      branchLimit,
      branches,
      features,
      allowedPages,
      whatsappConfig,
      bookingConfig,
      adminName,
      doctorQualification,
      adminEmail,
      password,
      accessStartDate,
      accessDurationYears,
      sellingPrice,
    } = req.body || {};

    if (name !== undefined && String(name).trim()) hospital.name = String(name).trim();
    if (slug !== undefined && String(slug).trim()) {
      hospital.slug = normalizeSlug(slug);
    } else if (!hospital.slug && hospital.name) {
      hospital.slug = normalizeSlug(hospital.name);
    }
    if (clinicType === 'human' || clinicType === 'veterinary') hospital.clinicType = clinicType;
    if (address !== undefined) hospital.address = String(address || '').trim();
    if (latitude !== undefined) hospital.latitude = parseOptionalCoord(latitude);
    if (longitude !== undefined) hospital.longitude = parseOptionalCoord(longitude);
    if (attendanceRadiusMeters !== undefined) {
      hospital.attendanceRadiusMeters = parseRadiusMeters(
        attendanceRadiusMeters,
        hospital.attendanceRadiusMeters || 300,
      );
    }
    if (phone !== undefined) hospital.phone = String(phone || '').trim();
    if (email !== undefined) hospital.email = String(email || '').trim();
    if (logoDataUrl !== undefined) hospital.logoDataUrl = String(logoDataUrl || '');
    if (ALLOWED_THEMES.includes(theme)) hospital.theme = theme;
    if (primaryColor && /^#[0-9a-f]{3,8}$/i.test(String(primaryColor))) hospital.primaryColor = String(primaryColor);
    if (status === 'Active' || status === 'Suspended') {
      hospital.status = status;
    }

    if (branchEnabled !== undefined) hospital.branchEnabled = Boolean(branchEnabled);
    if (branchLimit !== undefined) {
      hospital.branchLimit = hospital.branchEnabled ? Math.max(1, Number(branchLimit || 1)) : 1;
    }
    if (branches !== undefined) {
      hospital.branches = sanitizeBranches(branches, hospital.branchEnabled, hospital.branchLimit, hospital);
    } else if (Array.isArray(hospital.branches) && hospital.branches.length > hospital.branchLimit) {
      hospital.branches = hospital.branches.slice(0, hospital.branchLimit);
    }

    const mergedFeatures = {
      whatsapp: features?.whatsapp !== undefined ? Boolean(features.whatsapp) : hospital.features?.whatsapp !== false,
      certificates: features?.certificates !== undefined ? Boolean(features.certificates) : hospital.features?.certificates !== false,
      reports: features?.reports !== undefined ? Boolean(features.reports) : hospital.features?.reports !== false,
      patientSignup:
        features?.patientSignup !== undefined
          ? Boolean(features.patientSignup)
          : hospital.features?.patientSignup !== false,
      visitFiles:
        features?.visitFiles !== undefined
          ? Boolean(features.visitFiles)
          : hospital.features?.visitFiles !== false,
      xrayImaging:
        features?.xrayImaging !== undefined
          ? Boolean(features.xrayImaging)
          : hospital.features?.xrayImaging !== false,
    };
    hospital.features = mergedFeatures;

    if (allowedPages !== undefined) {
      const { allowedPages: nextPages } = normalizeFeaturesAndPages(mergedFeatures, allowedPages, hospital.clinicType);
      hospital.allowedPages = nextPages;
    } else {
      hospital.allowedPages = {
        ...Hospital.DEFAULT_ALLOWED_PAGES,
        ...(hospital.allowedPages || {}),
        whatsapp: mergedFeatures.whatsapp,
        certificates: mergedFeatures.certificates,
        reports: mergedFeatures.reports,
      };
    }
    hospital.markModified('allowedPages');

    if (whatsappConfig !== undefined) {
      hospital.whatsappConfig = sanitizeWhatsappConfig({
        ...(hospital.whatsappConfig?.toObject?.() || hospital.whatsappConfig || {}),
        ...whatsappConfig,
      });
    }

    if (bookingConfig !== undefined) {
      hospital.bookingConfig = sanitizeBookingConfig(bookingConfig, hospital.bookingConfig);
      hospital.markModified('bookingConfig');
    }

    if (adminName !== undefined && String(adminName).trim()) {
      hospital.adminName = String(adminName).trim();
    }
    if (doctorQualification !== undefined) {
      hospital.doctorQualification = String(doctorQualification || '').trim();
    }
    if (accessStartDate !== undefined || accessDurationYears !== undefined) {
      const nextStart =
        accessStartDate !== undefined
          ? String(accessStartDate || '').trim()
          : hospital.accessStartDate || '';
      const nextYears =
        accessDurationYears !== undefined
          ? accessDurationYears
          : hospital.accessDurationYears || 1;
      const accessPeriod = computeAccessPeriod(nextStart, nextYears);
      hospital.accessStartDate = accessPeriod.accessStartDate;
      hospital.accessDurationYears = accessPeriod.accessDurationYears;
      hospital.accessEndDate = accessPeriod.accessEndDate;
    }
    if (sellingPrice !== undefined) {
      hospital.sellingPrice = Number.isFinite(Number(sellingPrice)) ? Math.max(0, Number(sellingPrice)) : 0;
    }

    // Update linked admin staff account if requested
    let adminStaff = null;
    if (hospital.adminStaffId) {
      adminStaff = await Staff.findById(hospital.adminStaffId).catch(() => null);
    }
    if (!adminStaff && hospital.adminEmail) {
      adminStaff = await Staff.findOne({ hospitalId: hospital._id.toString(), email: hospital.adminEmail }).catch(() => null);
    }
    if (adminStaff) {
      if (adminName !== undefined && String(adminName).trim()) {
        adminStaff.name = String(adminName).trim();
      }
      if (adminEmail && String(adminEmail).trim().toLowerCase() !== adminStaff.email) {
        const nextEmail = String(adminEmail).trim().toLowerCase();
        const clash = await Staff.exists({ email: nextEmail, _id: { $ne: adminStaff._id } });
        if (clash) {
          return res.status(409).json({ error: 'EMAIL_TAKEN', message: 'Another account already uses this email.' });
        }
        adminStaff.email = nextEmail;
        hospital.adminEmail = nextEmail;
      }
      if (password && String(password).trim().length > 0) {
        if (String(password).length < 6) {
          return res.status(400).json({ error: 'WEAK_PASSWORD', message: 'Password must be at least 6 characters.' });
        }
        adminStaff.password = await bcrypt.hash(String(password), 10);
      }
      adminStaff.branchAccess = (hospital.branches || []).map((b) => b.name);
      if (['Super Admin', 'Clinic Owner'].includes(adminStaff.role)) {
        adminStaff.role = 'Admin';
      }
      await adminStaff.save();
    }

    await hospital.save();

    const hospitalId = hospital._id.toString();
    await Config.findOneAndUpdate(
      { hospitalId, key: 'feature-toggles' },
      { $set: { hospitalId, data: mergedFeatures } },
      { upsert: true },
    );

    const existingSettings = await Config.findOne({ hospitalId, key: 'clinic-settings' });
    if (existingSettings) {
      existingSettings.data = {
        ...(existingSettings.data || {}),
        clinicName: hospital.name,
        phone: hospital.phone,
        email: hospital.email,
        address: hospital.address,
        clinicLogo: logoDataUrl !== undefined ? hospital.logoDataUrl : (hospital.logoDataUrl || existingSettings.data?.clinicLogo || ''),
        theme: hospital.theme,
        primaryColor: hospital.primaryColor,
      };
      existingSettings.markModified('data');
      await existingSettings.save();
    }

    const existingLetterhead = await Config.findOne({ hospitalId, key: 'certificate-letterhead' });
    const nextLetterhead = {
      ...(existingLetterhead?.data || {}),
      clinicName: hospital.name,
      address: hospital.address,
      phone: hospital.phone,
      email: hospital.email,
      logoDataUrl:
        logoDataUrl !== undefined
          ? hospital.logoDataUrl
          : hospital.logoDataUrl || existingLetterhead?.data?.logoDataUrl || '',
      primaryColor: hospital.primaryColor,
      doctorName: hospital.adminName || existingLetterhead?.data?.doctorName || '',
      doctorPosition:
        doctorQualification !== undefined
          ? hospital.doctorQualification
          : existingLetterhead?.data?.doctorPosition || hospital.doctorQualification || '',
    };
    await Config.findOneAndUpdate(
      { hospitalId, key: 'certificate-letterhead' },
      { $set: { hospitalId, data: nextLetterhead } },
      { upsert: true },
    );

    res.json(serializeHospitalAdminView(hospital));
  }),
);

router.delete(
  '/hospitals/:id',
  asyncHandler(async (req, res) => {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Hospital not found' });
    }

    const hospitalId = hospital._id.toString();
    await Promise.all([
      ...TENANT_MODELS.map((Model) => Model.deleteMany({ hospitalId })),
      Staff.deleteMany({ hospitalId }),
    ]);
    await Hospital.findByIdAndDelete(hospitalId);

    res.json({ success: true, id: hospitalId });
  }),
);

module.exports = router;
