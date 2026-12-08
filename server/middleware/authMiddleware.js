const jwt = require('jsonwebtoken');
const Staff = require('../models/Staff');
const Owner = require('../models/Owner');
const Hospital = require('../models/Hospital');
const { ROOT_SUPER_ADMIN_EMAIL, PLATFORM_HOSPITAL_ID } = require('../services/superAdmin');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters before starting the server');
}

async function authRequired(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'NO_TOKEN', message: 'Authentication required' });
  }

  const token = header.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.accountType === 'patient') {
      req.user = {
        ...decoded,
        role: 'Pet Owner',
        accountType: 'patient',
        isRootSuperAdmin: false,
      };
      return next();
    }
    if (!decoded.hospitalId || !decoded.role) {
      const staff = await Staff.findById(decoded.sub).select('hospitalId role email').lean();
      if (!staff) {
        return res.status(401).json({ error: 'NOT_FOUND', message: 'User not found' });
      }
      decoded.hospitalId = staff.hospitalId || 'default';
      decoded.role = staff.role;
      decoded.email = staff.email;
      decoded.isRootSuperAdmin =
        staff.email?.toLowerCase() === ROOT_SUPER_ADMIN_EMAIL || staff.hospitalId === PLATFORM_HOSPITAL_ID;
    }
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'INVALID_TOKEN', message: 'Session expired or invalid' });
  }
}

function staffOnly(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'NO_TOKEN', message: 'Authentication required' });
  if (req.user.accountType === 'patient') {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Staff access required' });
  }
  next();
}

async function patientAuthRequired(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'NO_TOKEN', message: 'Authentication required' });
  if (req.user.accountType !== 'patient') {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Patient portal account required' });
  }
  try {
    const owner = await Owner.findById(req.user.sub).lean();
    if (!owner || owner.portalEnabled === false) {
      return res.status(401).json({ error: 'NOT_FOUND', message: 'Patient account not found or disabled' });
    }
    const hospitalId = String(owner.hospitalId || req.user.hospitalId || '');
    const hospital = await Hospital.findById(hospitalId).lean().catch(() => null);
    if (!hospital || hospital.status === 'Suspended') {
      return res.status(403).json({ error: 'HOSPITAL_SUSPENDED', message: 'Clinic portal is currently unavailable' });
    }
    if (hospital.features?.patientSignup === false) {
      return res.status(403).json({ error: 'SIGNUP_DISABLED', message: 'Patient signup and portal are currently disabled for this clinic' });
    }
    req.patient = {
      id: owner._id.toString(),
      hospitalId,
      owner,
      hospital,
    };
    next();
  } catch (err) {
    next(err);
  }
}

function requireRole(...roles) {
  return async (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'NO_TOKEN', message: 'Authentication required' });

    const staff = await Staff.findById(req.user.sub);
    if (!staff) return res.status(401).json({ error: 'NOT_FOUND', message: 'User not found' });

    if (!roles.includes(staff.role)) {
      return res.status(403).json({ error: 'FORBIDDEN', message: 'Insufficient permissions' });
    }

    next();
  };
}

function requireRootSuperAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'NO_TOKEN', message: 'Authentication required' });
  if (!req.user.isRootSuperAdmin) {
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Platform Super Admin access required' });
  }
  next();
}

function requireBranchAccess(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'NO_TOKEN', message: 'Authentication required' });

  Staff.findById(req.user.sub)
    .then((staff) => {
      if (!staff) return res.status(401).json({ error: 'NOT_FOUND', message: 'User not found' });

      if (['Super Admin', 'Admin', 'Clinic Owner'].includes(staff.role)) {
        req.staff = staff;
        return next();
      }

      const requestedBranch = req.query.branch || req.body.branch;
      if (!requestedBranch) {
        req.staff = staff;
        return next();
      }

      const hasAccess =
        staff.branch === requestedBranch ||
        (staff.branchAccess && staff.branchAccess.includes(requestedBranch));

      if (!hasAccess) {
        return res.status(403).json({ error: 'BRANCH_DENIED', message: 'You do not have access to this branch' });
      }

      req.staff = staff;
      next();
    })
    .catch((err) => next(err));
}

module.exports = { authRequired, staffOnly, patientAuthRequired, requireRole, requireRootSuperAdmin, requireBranchAccess };
