const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const asyncHandler = require('../middleware/asyncHandler');
const Staff = require('../models/Staff');
const Owner = require('../models/Owner');
const Hospital = require('../models/Hospital');
const { sendPasswordResetEmail } = require('../services/mailer');
const { normalizeSlug, sanitizeBookingConfig, resolveHospitalBySlug } = require('../utils/hospitalSlug');
const {
  ROOT_SUPER_ADMIN_EMAIL,
  PLATFORM_HOSPITAL_ID,
} = require('../services/superAdmin');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters before starting the server');
}
const JWT_EXPIRY = '7d';

function isRootUser(staff) {
  if (!staff) return false;
  return (
    String(staff.email || '').toLowerCase() === ROOT_SUPER_ADMIN_EMAIL ||
    staff.hospitalId === PLATFORM_HOSPITAL_ID
  );
}

function signToken(staff) {
  const id = typeof staff === 'object' && staff._id ? staff._id.toString() : String(staff);
  const hospitalId = typeof staff === 'object' ? staff.hospitalId || 'default' : 'default';
  const role = typeof staff === 'object' ? staff.role || 'Staff' : 'Staff';
  const email = typeof staff === 'object' ? staff.email || '' : '';
  return jwt.sign(
    {
      sub: id,
      hospitalId,
      role,
      email,
      isRootSuperAdmin: isRootUser(typeof staff === 'object' ? staff : null),
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY },
  );
}

function signPatientToken(owner) {
  const id = typeof owner === 'object' && owner._id ? owner._id.toString() : String(owner);
  const hospitalId = typeof owner === 'object' ? owner.hospitalId || 'default' : 'default';
  const email = typeof owner === 'object' ? owner.email || '' : '';
  return jwt.sign(
    {
      sub: id,
      hospitalId,
      role: 'Pet Owner',
      accountType: 'patient',
      email,
      isRootSuperAdmin: false,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY },
  );
}

function serializePatientUser(owner) {
  const o = typeof owner.toObject === 'function' ? owner.toObject() : owner;
  return {
    id: o._id.toString(),
    ownerId: o._id.toString(),
    hospitalId: String(o.hospitalId || ''),
    customerId: o.customerId || '',
    name: o.name || '',
    email: o.email || '',
    phone: o.phone || '',
    role: 'Pet Owner',
    accountType: 'patient',
    branch: '',
    branchAccess: [],
    status: o.portalEnabled === false ? 'Inactive' : 'Active',
    shift: '',
    isRootSuperAdmin: false,
  };
}

function serializeHospitalForClient(hospital) {
  if (!hospital) return null;
  const h = typeof hospital.toObject === 'function' ? hospital.toObject() : hospital;
  return {
    id: h._id.toString(),
    slug: h.slug || normalizeSlug(h.name),
    name: h.name || '',
    clinicType: h.clinicType || 'veterinary',
    address: h.address || '',
    latitude: typeof h.latitude === 'number' && Number.isFinite(h.latitude) ? h.latitude : null,
    longitude: typeof h.longitude === 'number' && Number.isFinite(h.longitude) ? h.longitude : null,
    attendanceRadiusMeters:
      Number.isFinite(Number(h.attendanceRadiusMeters)) && Number(h.attendanceRadiusMeters) > 0
        ? Number(h.attendanceRadiusMeters)
        : 300,
    phone: h.phone || '',
    email: h.email || '',
    logoDataUrl: h.logoDataUrl || '',
    theme: h.theme || 'light',
    primaryColor: h.primaryColor || '#4C1D95',
    status: h.status || 'Active',
    isDefault: Boolean(h.isDefault),
    branchEnabled: h.branchEnabled !== false,
    branchLimit: Math.max(1, Number(h.branchLimit || 1)),
    branches: Array.isArray(h.branches) ? h.branches : [],
    features: {
      whatsapp: h.features?.whatsapp !== false,
      certificates: h.features?.certificates !== false,
      reports: h.features?.reports !== false,
      patientSignup: h.features?.patientSignup !== false,
      visitFiles: h.features?.visitFiles !== false,
      xrayImaging: h.features?.xrayImaging !== false,
    },
    allowedPages: {
      ...Hospital.DEFAULT_ALLOWED_PAGES,
      ...(h.allowedPages || {}),
    },
    adminName: h.adminName || '',
    doctorQualification: h.doctorQualification || '',
    accessStartDate: h.accessStartDate || '',
    accessDurationYears: Number(h.accessDurationYears) > 0 ? Number(h.accessDurationYears) : 1,
    accessEndDate: h.accessEndDate || '',
    bookingConfig: sanitizeBookingConfig(h.bookingConfig),
    whatsappConfigured: Boolean(h.whatsappConfig?.accessToken && h.whatsappConfig?.phoneNumberId),
  };
}

async function resolveUserContext(staff) {
  const root = isRootUser(staff);
  if (root) {
    return {
      user: { ...staff.toSafeObject(), isRootSuperAdmin: true, hospitalId: PLATFORM_HOSPITAL_ID },
      hospital: null,
    };
  }

  let hospital = null;
  if (staff.hospitalId && staff.hospitalId !== 'default' && staff.hospitalId !== PLATFORM_HOSPITAL_ID) {
    hospital = await Hospital.findById(staff.hospitalId).catch(() => null);
  }
  if (!hospital) {
    hospital = await Hospital.findOne({ isDefault: true }).catch(() => null);
    if (!hospital) {
      hospital = await Hospital.findOne().sort({ createdAt: 1 }).catch(() => null);
    }
    if (hospital) {
      staff.hospitalId = hospital._id.toString();
      await Staff.updateOne({ _id: staff._id }, { $set: { hospitalId: staff.hospitalId } });
    }
  }

  return {
    user: { ...staff.toSafeObject(), isRootSuperAdmin: false, hospitalId: hospital ? hospital._id.toString() : staff.hospitalId || '' },
    hospital,
  };
}

function isHospitalAccessExpired(hospital) {
  if (!hospital || !hospital.accessEndDate) return false;
  const todayISO = new Date().toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(hospital.accessEndDate) && todayISO > hospital.accessEndDate;
}

const login = asyncHandler(async (req, res) => {
  const { email, password, hospitalSlug } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'MISSING_CREDENTIALS', message: 'Email and password are required' });
  }

  const lowerEmail = String(email).trim().toLowerCase();

  // If hospitalSlug is not explicitly pinning a clinic signup/login page, try staff first
  const staff = hospitalSlug ? null : await Staff.findOne({ email: lowerEmail });
  if (staff) {
    if (staff.status === 'Inactive' || staff.status === 'Suspended') {
      return res.status(403).json({ error: 'ACCOUNT_DISABLED', message: `Your account is ${staff.status.toLowerCase()}. Contact your administrator.` });
    }

    const valid = await bcrypt.compare(password, staff.password);
    if (!valid) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }

    const { user, hospital } = await resolveUserContext(staff);
    if (hospital && hospital.status === 'Suspended') {
      return res.status(403).json({
        error: 'HOSPITAL_SUSPENDED',
        message: `${hospital.name} is currently suspended. Contact platform administrator.`,
      });
    }
    if (!user.isRootSuperAdmin && isHospitalAccessExpired(hospital)) {
      return res.status(403).json({
        error: 'ACCESS_EXPIRED',
        message: `Access for ${hospital.name} expired on ${hospital.accessEndDate}. Please contact Crelosia administrator to renew.`,
      });
    }

    const now = new Date();
    staff.lastLogin = now;
    await Staff.updateOne({ _id: staff._id }, { $set: { lastLogin: now } });

    const token = signToken(staff);
    return res.json({
      token,
      user,
      hospital: serializeHospitalForClient(hospital),
    });
  }

  // Otherwise check Patient / Pet Owner portal accounts (strictly bound to their hospitalId)
  const ownerQuery = { email: lowerEmail, password: { $exists: true, $ne: '' } };
  let scopedHospital = null;
  if (hospitalSlug) {
    scopedHospital = await resolveHospitalBySlug(Hospital, hospitalSlug);
    if (!scopedHospital) {
      return res.status(404).json({ error: 'HOSPITAL_NOT_FOUND', message: 'Clinic link not found.' });
    }
    ownerQuery.hospitalId = scopedHospital._id.toString();
  }

  const candidates = await Owner.find(ownerQuery).select('+password');
  let matchedOwner = null;
  for (const cand of candidates) {
    if (cand.password && (await bcrypt.compare(password, cand.password))) {
      matchedOwner = cand;
      break;
    }
  }

  if (!matchedOwner) {
    return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
  }
  if (matchedOwner.portalEnabled === false) {
    return res.status(403).json({ error: 'ACCOUNT_DISABLED', message: 'Your patient portal account is disabled. Contact the clinic.' });
  }

  const hospital = scopedHospital || (await Hospital.findById(matchedOwner.hospitalId).catch(() => null));
  if (!hospital || hospital.status === 'Suspended') {
    return res.status(403).json({ error: 'HOSPITAL_SUSPENDED', message: 'This clinic portal is currently unavailable.' });
  }
  if (isHospitalAccessExpired(hospital)) {
    return res.status(403).json({ error: 'ACCESS_EXPIRED', message: 'Clinic portal access has expired. Please contact the clinic.' });
  }
  if (hospital.features?.patientSignup === false) {
    return res.status(403).json({ error: 'SIGNUP_DISABLED', message: 'Patient portal access is currently disabled for this clinic.' });
  }

  await Owner.updateOne({ _id: matchedOwner._id }, { $set: { lastLogin: new Date() } });
  const token = signPatientToken(matchedOwner);
  return res.json({
    token,
    user: serializePatientUser(matchedOwner),
    hospital: serializeHospitalForClient(hospital),
  });
});

const me = asyncHandler(async (req, res) => {
  if (req.user.accountType === 'patient') {
    const owner = await Owner.findById(req.user.sub);
    if (!owner || owner.portalEnabled === false) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Patient account not found' });
    }
    const hospital = await Hospital.findById(owner.hospitalId).catch(() => null);
    if (!hospital || hospital.status === 'Suspended') {
      return res.status(403).json({ error: 'HOSPITAL_SUSPENDED', message: 'Clinic portal is currently unavailable.' });
    }
    if (hospital.features?.patientSignup === false) {
      return res.status(403).json({ error: 'SIGNUP_DISABLED', message: 'Patient portal access is currently disabled for this clinic.' });
    }
    return res.json({
      ...serializePatientUser(owner),
      hospital: serializeHospitalForClient(hospital),
    });
  }

  const staff = await Staff.findById(req.user.sub);
  if (!staff) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'User not found' });
  }
  const { user, hospital } = await resolveUserContext(staff);
  if (hospital && hospital.status === 'Suspended') {
    return res.status(403).json({
      error: 'HOSPITAL_SUSPENDED',
      message: `${hospital.name} is currently suspended. Contact platform administrator.`,
    });
  }
  if (!user.isRootSuperAdmin && isHospitalAccessExpired(hospital)) {
    return res.status(403).json({
      error: 'ACCESS_EXPIRED',
      message: `Access for ${hospital.name} expired on ${hospital.accessEndDate}. Please contact Crelosia administrator to renew.`,
    });
  }
  res.json({
    ...user,
    hospital: serializeHospitalForClient(hospital),
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'MISSING_FIELDS', message: 'Current and new password are required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'WEAK_PASSWORD', message: 'New password must be at least 6 characters' });
  }

  if (req.user.accountType === 'patient') {
    const owner = await Owner.findById(req.user.sub).select('+password');
    if (!owner) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Account not found' });
    }
    const valid = owner.password ? await bcrypt.compare(currentPassword, owner.password) : false;
    if (!valid) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Current password is incorrect' });
    }
    owner.password = await bcrypt.hash(newPassword, 10);
    await owner.save();
    return res.json({ success: true, message: 'Password changed successfully' });
  }

  const staff = await Staff.findById(req.user.sub);
  if (!staff) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'User not found' });
  }

  const valid = await bcrypt.compare(currentPassword, staff.password);
  if (!valid) {
    return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Current password is incorrect' });
  }

  staff.password = await bcrypt.hash(newPassword, 10);
  await staff.save();
  res.json({ success: true, message: 'Password changed successfully' });
});

const requestReset = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'MISSING_EMAIL', message: 'Email is required' });
  }

  const staff = await Staff.findOne({ email: email.toLowerCase() });
  if (!staff) {
    return res.json({ success: true, message: 'If that email exists, a reset link has been sent' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  staff.resetToken = crypto.createHash('sha256').update(token).digest('hex');
  staff.resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000);
  await staff.save();

  const appUrl = (process.env.APP_URL || '').replace(/\/+$/, '');
  const resetUrl = `${appUrl}/login?token=${token}&email=${encodeURIComponent(staff.email)}`;
  try {
    await sendPasswordResetEmail({ to: staff.email, name: staff.name, resetUrl });
  } catch (err) {
    console.error('Password reset email failed:', err.message);
    return res.status(500).json({ error: 'EMAIL_FAILED', message: 'We could not send the reset email. Please try again later.' });
  }

  res.json({ success: true, message: 'If that email exists, a reset link has been sent' });
});

const confirmReset = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) {
    return res.status(400).json({ error: 'MISSING_FIELDS', message: 'Token and new password are required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'WEAK_PASSWORD', message: 'New password must be at least 6 characters' });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const staff = await Staff.findOne({
    resetToken: tokenHash,
    resetTokenExpiry: { $gt: new Date() },
  });

  if (!staff) {
    return res.status(400).json({ error: 'INVALID_TOKEN', message: 'Reset token is invalid or expired' });
  }

  staff.password = await bcrypt.hash(newPassword, 10);
  staff.resetToken = '';
  staff.resetTokenExpiry = null;
  if (staff.status === 'Suspended') staff.status = 'Active';
  await staff.save();

  res.json({ success: true, message: 'Password reset successfully. You can now sign in.' });
});

const updateStatus = asyncHandler(async (req, res) => {
  const requester = await Staff.findById(req.user.sub);
  if (!requester) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Requester not found' });
  }

  const canManage = ['Super Admin', 'Admin', 'Clinic Owner', 'Branch Manager'].includes(requester.role);
  if (!canManage) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'You do not have permission to manage account status' });
  }

  const staff = await Staff.findById(req.params.id);
  if (!staff) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Staff member not found' });
  }

  if (!req.user.isRootSuperAdmin && staff.hospitalId !== requester.hospitalId) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Staff member belongs to another hospital' });
  }

  if (['Super Admin', 'Admin'].includes(staff.role) && !['Super Admin', 'Admin'].includes(requester.role)) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Cannot modify an Admin account' });
  }

  const { status } = req.body;
  if (!['Active', 'On leave', 'Inactive', 'Suspended'].includes(status)) {
    return res.status(400).json({ error: 'INVALID_STATUS', message: 'Invalid status value' });
  }

  staff.status = status;
  await staff.save();
  res.json(staff.toSafeObject());
});

const setStaffPassword = asyncHandler(async (req, res) => {
  const requester = await Staff.findById(req.user.sub);
  if (!requester) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Requester not found' });
  }

  const canManage = ['Super Admin', 'Admin', 'Clinic Owner', 'Branch Manager'].includes(requester.role);
  if (!canManage) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'You do not have permission to set passwords' });
  }

  const staff = await Staff.findById(req.params.id);
  if (!staff) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Staff member not found' });
  }

  if (!req.user.isRootSuperAdmin && staff.hospitalId !== requester.hospitalId) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Staff member belongs to another hospital' });
  }

  if (['Super Admin', 'Admin'].includes(staff.role) && !['Super Admin', 'Admin'].includes(requester.role)) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Cannot modify an Admin account' });
  }

  const { password } = req.body;
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'WEAK_PASSWORD', message: 'Password must be at least 6 characters' });
  }

  staff.password = await bcrypt.hash(password, 10);
  await staff.save();
  res.json({ success: true });
});

const register = asyncHandler(async (req, res) => {
  const {
    name, email, password, phone, clinicName, branchName, address, clinicType, doctorQualification,
  } = req.body;

  if (!name || !email || !password || !clinicName || !branchName) {
    return res.status(400).json({
      error: 'MISSING_FIELDS',
      message: 'Name, email, password, clinic name, and branch name are required',
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      error: 'WEAK_PASSWORD',
      message: 'Password must be at least 6 characters',
    });
  }

  const existing = await Staff.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(409).json({
      error: 'EMAIL_TAKEN',
      message: 'An account with that email already exists',
    });
  }

  const hashed = await bcrypt.hash(password, 10);
  const branch = branchName.trim();
  const normalizedType = clinicType === 'human' ? 'human' : 'veterinary';

  const hospital = await Hospital.create({
    name: clinicName.trim(),
    clinicType: normalizedType,
    address: (address || '').trim(),
    phone: (phone || '').trim(),
    email: email.toLowerCase(),
    theme: 'light',
    primaryColor: '#4C1D95',
    branchEnabled: true,
    branchLimit: 1,
    branches: [
      {
        id: 'branch-1',
        name: branch,
        phone: (phone || '').trim(),
        email: email.toLowerCase(),
        address: (address || '').trim(),
        status: 'Active',
      },
    ],
    features: { whatsapp: true, certificates: true, reports: true, patientSignup: true },
    allowedPages: {
      ...Hospital.DEFAULT_ALLOWED_PAGES,
      ...(normalizedType === 'human' ? { grooming: false, boarding: false } : {}),
    },
    adminName: name.trim(),
    doctorQualification: String(doctorQualification || '').trim(),
    adminEmail: email.toLowerCase(),
  });

  const owner = await Staff.create({
    hospitalId: hospital._id.toString(),
    name: name.trim(),
    email: email.toLowerCase(),
    password: hashed,
    role: 'Admin',
    branch,
    branchAccess: [branch],
    phone: phone?.trim() || '',
    status: 'Active',
    hireDate: new Date().toISOString().slice(0, 10),
    department: 'Administration',
    employmentType: 'Full-time',
  });

  hospital.adminStaffId = owner._id.toString();
  await hospital.save();

  const token = signToken(owner);
  res.status(201).json({
    token,
    user: { ...owner.toSafeObject(), isRootSuperAdmin: false, hospitalId: hospital._id.toString() },
    hospital: serializeHospitalForClient(hospital),
  });
});

module.exports = {
  login,
  register,
  me,
  changePassword,
  requestReset,
  confirmReset,
  updateStatus,
  setStaffPassword,
  signToken,
  signPatientToken,
  serializePatientUser,
  serializeHospitalForClient,
};
