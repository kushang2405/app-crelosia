const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const DiagnosticReport = require('../models/DiagnosticReport');
const Certificate = require('../models/Certificate');
const Owner = require('../models/Owner');
const Pet = require('../models/Pet');
const Appointment = require('../models/Appointment');
const Vaccination = require('../models/Vaccination');
const Grooming = require('../models/Grooming');
const Prescription = require('../models/Prescription');
const XrayStudy = require('../models/XrayStudy');
const Config = require('../models/Config');
const Hospital = require('../models/Hospital');
const WhatsappLog = require('../models/WhatsappLog');
const {
  getWhatsappConfigForHospital,
  normalizePhone,
  sendDocumentTemplate,
  sendAppointmentReminder,
  sendVaccinationDueAlert,
  sendGroomingPickupAlert,
  checkTemplatesStatus,
  verifyWebhookSignature,
} = require('../services/whatsapp');
const { sendDueReminders, sendDueVaccinationReminders } = require('../services/appointmentReminders');
const { authRequired } = require('../middleware/authMiddleware');

const router = express.Router();

const SOURCES = {
  reports: {
    model: DiagnosticReport,
    typeOf: (doc) => doc.otherTestType || doc.reportType,
    petNameOf: (doc) => doc.petSnapshot?.name,
    noun: 'report',
  },
  certificates: {
    model: Certificate,
    typeOf: (doc) => doc.certificateType,
    petNameOf: (doc) => doc.petName,
    noun: 'certificate',
  },
};

const DAY_MS = 24 * 60 * 60 * 1000;

async function ensureWhatsappEnabledForHospital(hospitalId) {
  if (!hospitalId || hospitalId === '__platform__') return null;
  const hospital = await Hospital.findById(hospitalId).lean().catch(() => null);
  if (hospital && hospital.features?.whatsapp === false) {
    throw Object.assign(new Error('WhatsApp integration is disabled for this clinic.'), { status: 403, code: 'FEATURE_DISABLED' });
  }
  return hospital;
}

router.get(
  '/webhook',
  asyncHandler(async (req, res) => {
    const token = req.query['hub.verify_token'];
    const isSubscribe = req.query['hub.mode'] === 'subscribe';
    if (!isSubscribe || !token) return res.sendStatus(403);

    const matchingHospital = await Hospital.exists({ 'whatsappConfig.verifyToken': token });
    const envMatches = process.env.WHATSAPP_VERIFY_TOKEN && token === process.env.WHATSAPP_VERIFY_TOKEN;
    if (!matchingHospital && !envMatches) return res.sendStatus(403);

    res.status(200).send(req.query['hub.challenge']);
  }),
);

router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const firstEntry = req.body?.entry?.[0];
    const wabaId = firstEntry?.id;
    const phoneNumberId = firstEntry?.changes?.[0]?.value?.metadata?.phone_number_id;

    let hospital = null;
    if (wabaId || phoneNumberId) {
      hospital = await Hospital.findOne({
        $or: [
          ...(wabaId ? [{ 'whatsappConfig.businessAccountId': wabaId }] : []),
          ...(phoneNumberId ? [{ 'whatsappConfig.phoneNumberId': phoneNumberId }] : []),
        ],
      }).lean();
    }
    const waCfg = await getWhatsappConfigForHospital(hospital);
    if (!verifyWebhookSignature(req.rawBody, req.get('X-Hub-Signature-256'), waCfg)) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    const statuses = (req.body?.entry || [])
      .flatMap((entry) => entry.changes || [])
      .flatMap((change) => change.value?.statuses || []);

    await Promise.all(
      statuses.map((status) =>
        Appointment.updateOne(
          { whatsappMessageId: status.id, ...(hospital ? { hospitalId: hospital._id.toString() } : {}) },
          {
            $set: {
              whatsappStatus: status.status || '',
              whatsappError: status.errors?.[0]?.title || status.errors?.[0]?.message || '',
            },
          },
        ),
      ),
    );
    res.sendStatus(200);
  }),
);

router.get(
  '/reminder-stats',
  authRequired,
  asyncHandler(async (req, res) => {
    const hospitalId = req.user.hospitalId;
    const now = new Date();
    const [totalSent, sentLast24h, pending, recent, lastRunDoc] = await Promise.all([
      Appointment.countDocuments({ hospitalId, reminderSentAt: { $ne: null } }),
      Appointment.countDocuments({ hospitalId, reminderSentAt: { $gte: new Date(now.getTime() - DAY_MS) } }),
      Appointment.countDocuments({
        hospitalId,
        reminderSentAt: null,
        status: { $in: ['Scheduled', 'Rescheduled'] },
        date: { $gte: now.toISOString().slice(0, 10) },
      }),
      Appointment.find({ hospitalId, reminderSentAt: { $ne: null } }).sort({ reminderSentAt: -1 }).limit(20).lean(),
      Config.findOne({ hospitalId, key: 'reminder_cron_last_run' }).lean(),
    ]);
    const ownerIds = [...new Set(recent.map((a) => a.ownerId))];
    const petIds = [...new Set(recent.map((a) => a.petId))];
    const [owners, pets] = await Promise.all([
      Owner.find({ _id: { $in: ownerIds }, hospitalId }).lean(),
      Pet.find({ _id: { $in: petIds }, hospitalId }).lean(),
    ]);
    const ownerName = new Map(owners.map((o) => [String(o._id), o.name]));
    const petName = new Map(pets.map((p) => [String(p._id), p.name]));
    res.json({
      totalSent,
      sentLast24h,
      pending,
      lastRun: lastRunDoc?.data || null,
      recent: recent.map((a) => ({
        id: String(a._id),
        ownerName: ownerName.get(a.ownerId) || '',
        petName: petName.get(a.petId) || '',
        date: a.date,
        time: a.time,
        sentAt: a.reminderSentAt,
        whatsappStatus: a.whatsappStatus || 'accepted',
        whatsappError: a.whatsappError || '',
        whatsappMessageId: a.whatsappMessageId || '',
      })),
    });
  }),
);

function safeFileName(name) {
  return String(name || 'Document').replace(/[\\/:*?"<>|]+/g, '').trim() || 'Document';
}

router.post(
  '/send-document',
  authRequired,
  asyncHandler(async (req, res) => {
    const hospitalId = req.user.hospitalId;
    const hospital = await ensureWhatsappEnabledForHospital(hospitalId);
    const waCfg = await getWhatsappConfigForHospital(hospital || hospitalId);

    const kind = req.body?.kind;
    const isHuman = hospital?.clinicType === 'human';

    if (kind === 'prescriptions') {
      const rx = await Prescription.findOne({ _id: req.body.id, hospitalId }).lean();
      if (!rx) return res.status(404).json({ error: 'NOT_FOUND', message: 'Prescription not found' });
      const rawPdfData = typeof req.body?.pdfData === 'string' ? req.body.pdfData : '';
      if (!rawPdfData) {
        return res.status(400).json({ error: 'NO_PDF', message: 'Missing prescription PDF data.' });
      }
      const [owner, pet] = await Promise.all([
        rx.ownerId ? Owner.findOne({ _id: rx.ownerId, hospitalId }).lean() : Promise.resolve(null),
        rx.petId ? Pet.findOne({ _id: rx.petId, hospitalId }).lean() : Promise.resolve(null),
      ]);
      const resolvedOwner =
        owner || (pet?.ownerId ? await Owner.findOne({ _id: pet.ownerId, hospitalId }).lean() : null);
      const phone = resolvedOwner?.phone || pet?.phone;
      const to = normalizePhone(phone, waCfg);
      if (!to) return res.status(400).json({ error: 'NO_PHONE', message: 'No valid phone number on file.' });

      const petName = pet?.name || (isHuman ? 'Patient' : 'Pet');
      const ownerName = resolvedOwner?.name || petName || (isHuman ? 'Patient' : 'Pet Parent');
      const type = rx.prescriptionNumber ? `Prescription ${rx.prescriptionNumber}` : 'Prescription';
      const filename = `${safeFileName(petName)}-${safeFileName(rx.prescriptionNumber || 'Rx')}.pdf`;
      const pdfBuffer = Buffer.from(rawPdfData.split(',').pop(), 'base64');
      const templateName = waCfg.prescriptionTemplateName || 'crelosia_prescription';
      const bodyParameters = [ownerName, type, petName];

      try {
        const response = await sendDocumentTemplate(
          to,
          { templateName, pdfBuffer, filename, bodyParameters },
          waCfg,
        );
        const messageId = response.messages?.[0]?.id || '';
        await WhatsappLog.create({
          hospitalId,
          messageId,
          recipient: to,
          ownerName,
          petName,
          event: 'sent',
          status: 'accepted',
        }).catch(() => {});
        return res.json({ success: true, filename, messageId, to });
      } catch (err) {
        if (err.code === 132000 || err.code === 132001) {
          return res.status(400).json({
            error: 'TEMPLATE_NOT_APPROVED',
            message: err.message || `The WhatsApp template '${templateName}' does not exist or is not approved yet in Meta WhatsApp Manager.`,
          });
        }
        throw err;
      }
    }

    if (kind === 'xrays') {
      const xray = await XrayStudy.findOne({ _id: req.body.id, hospitalId }).lean();
      if (!xray) return res.status(404).json({ error: 'NOT_FOUND', message: 'X-Ray study not found' });
      const rawPdfData = (typeof req.body?.pdfData === 'string' && req.body.pdfData) || xray.pdfData || '';
      if (!rawPdfData) {
        return res.status(400).json({ error: 'NO_PDF', message: 'Missing X-Ray PDF data.' });
      }
      const [owner, pet] = await Promise.all([
        xray.ownerId ? Owner.findOne({ _id: xray.ownerId, hospitalId }).lean() : Promise.resolve(null),
        xray.petId ? Pet.findOne({ _id: xray.petId, hospitalId }).lean() : Promise.resolve(null),
      ]);
      const resolvedOwner =
        owner || (pet?.ownerId ? await Owner.findOne({ _id: pet.ownerId, hospitalId }).lean() : null);
      const phone = resolvedOwner?.phone || pet?.phone;
      const to = normalizePhone(phone, waCfg);
      if (!to) return res.status(400).json({ error: 'NO_PHONE', message: 'No valid phone number on file.' });

      const petName = pet?.name || (isHuman ? 'Patient' : 'Pet');
      const ownerName = resolvedOwner?.name || petName || (isHuman ? 'Patient' : 'Pet Parent');
      const type = xray.bodyRegion ? `X-Ray (${xray.bodyRegion})` : 'Radiology X-Ray Report';
      const filename = `${safeFileName(petName)}-${safeFileName(xray.studyNumber || 'XRay-Report')}.pdf`;
      const pdfBuffer = Buffer.from(rawPdfData.split(',').pop(), 'base64');
      const templateName = waCfg.reportTemplateName || 'pet_report';
      const bodyParameters = [ownerName, type, petName];

      try {
        const response = await sendDocumentTemplate(
          to,
          { templateName, pdfBuffer, filename, bodyParameters },
          waCfg,
        );
        const messageId = response.messages?.[0]?.id || '';
        const sentAt = new Date().toISOString();
        await Promise.all([
          XrayStudy.updateOne({ _id: xray._id }, { $set: { whatsappSentAt: sentAt, ...(req.body?.pdfData && !xray.pdfData ? { pdfData: req.body.pdfData } : {}) } }),
          WhatsappLog.create({
            hospitalId,
            messageId,
            recipient: to,
            ownerName,
            petName,
            event: 'sent',
            status: 'accepted',
          }).catch(() => {}),
        ]);
        return res.json({ success: true, filename, messageId, to, sentAt });
      } catch (err) {
        if (err.code === 132000 || err.code === 132001) {
          return res.status(400).json({
            error: 'TEMPLATE_NOT_APPROVED',
            message: err.message || `The WhatsApp template '${templateName}' does not exist or is not approved yet in Meta WhatsApp Manager.`,
          });
        }
        throw err;
      }
    }

    const source = SOURCES[kind];
    if (!source) return res.status(400).json({ error: 'BAD_REQUEST', message: 'Unknown document type' });

    const doc = await source.model.findOne({ _id: req.body.id, hospitalId }).lean();
    if (!doc) return res.status(404).json({ error: 'NOT_FOUND', message: 'Document not found' });
    if (!doc.pdfData) return res.status(400).json({ error: 'NO_PDF', message: 'This document has no PDF saved.' });

    const owner = await Owner.findOne({ _id: doc.ownerId, hospitalId }).lean();
    const phone = owner?.phone || doc.ownerSnapshot?.phone || doc.ownerPhone;
    const to = normalizePhone(phone, waCfg);
    if (!to) return res.status(400).json({ error: 'NO_PHONE', message: 'No valid phone number on file.' });

    const petName = source.petNameOf(doc) || (isHuman ? 'Patient' : 'Pet');
    const type = source.typeOf(doc) || 'Document';
    const ownerName = owner?.name || doc.ownerSnapshot?.name || doc.ownerName || petName || (isHuman ? 'Patient' : 'Pet Parent');
    const filename = `${safeFileName(petName)}-${safeFileName(type)}.pdf`;
    const pdfBuffer = Buffer.from(doc.pdfData.split(',').pop(), 'base64');

    const templateName = kind === 'reports' ? waCfg.reportTemplateName : waCfg.certificateTemplateName;
    const bodyParameters = [ownerName, type, petName];

    try {
      const response = await sendDocumentTemplate(
        to,
        { templateName, pdfBuffer, filename, bodyParameters },
        waCfg,
      );
      const messageId = response.messages?.[0]?.id || '';
      await WhatsappLog.create({
        hospitalId,
        messageId,
        recipient: to,
        ownerName,
        petName,
        event: 'sent',
        status: 'accepted',
      }).catch(() => {});
      res.json({ success: true, filename, messageId });
    } catch (err) {
      if (err.code === 132000 || err.code === 132001) {
        return res.status(400).json({
          error: 'TEMPLATE_NOT_APPROVED',
          message: err.message || `The WhatsApp template '${templateName}' does not exist or is not approved yet in Meta WhatsApp Manager.`,
        });
      }
      throw err;
    }
  }),
);

router.get(
  '/templates/status',
  authRequired,
  asyncHandler(async (req, res) => {
    const hospitalId = req.user.hospitalId;
    const hospital = await ensureWhatsappEnabledForHospital(hospitalId);
    const waCfg = await getWhatsappConfigForHospital(hospital || hospitalId);
    const result = await checkTemplatesStatus(waCfg);
    res.json(result);
  }),
);

router.post(
  '/reminders/test',
  authRequired,
  asyncHandler(async (req, res) => {
    const hospitalId = req.user.hospitalId;
    const hospital = await ensureWhatsappEnabledForHospital(hospitalId);
    const waCfg = await getWhatsappConfigForHospital(hospital || hospitalId);

    const to = normalizePhone(req.body?.phone, waCfg);
    if (!to) return res.status(400).json({ error: 'NO_PHONE', message: 'Provide a valid phone number to test.' });

    const isHuman = hospital?.clinicType === 'human';
    const ownerName = req.body?.ownerName || (isHuman ? 'Aarav Patel' : 'Pet Parent');
    const petName = req.body?.petName || (isHuman ? 'General Consultation' : 'Buddy');
    const dateTime = req.body?.dateTime || 'tomorrow at 10:30 AM';

    try {
      const isToday = /today/i.test(dateTime);
      const isTomorrow = /tomorrow/i.test(dateTime);
      const timing = {
        isToday,
        isTomorrow,
        fullLabel: dateTime,
        timeOnly: dateTime.replace(/^(today|tomorrow)\s*/i, '') || dateTime,
      };
      const response = await sendAppointmentReminder(to, [ownerName, petName, dateTime], timing, waCfg);
      res.json({ success: true, messageId: response.messages?.[0]?.id, to });
    } catch (err) {
      if (err.code === 132000 || err.code === 132001) {
        return res.status(400).json({
          error: 'TEMPLATE_NOT_APPROVED',
          message: err.message,
        });
      }
      throw err;
    }
  }),
);

router.all(
  '/reminders/cron',
  asyncHandler(async (req, res) => {
    const secret = req.query?.secret || req.headers['x-cron-secret'] || (req.headers['authorization'] || '').replace(/^Bearer\s+/i, '');
    const validSecret = process.env.CRON_SECRET || 'crelosia_cron_secret_2026_secure';
    if (secret !== validSecret && !req.user) {
      return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid or missing cron secret.' });
    }
    const result = await sendDueReminders('vps-cron');
    res.json({ success: true, ...result });
  }),
);

router.post(
  '/reminders/run',
  authRequired,
  asyncHandler(async (req, res) => {
    const hospitalId = req.user.hospitalId;
    await ensureWhatsappEnabledForHospital(hospitalId);
    const result = await sendDueReminders('manual', new Date(), hospitalId);
    res.json({ success: true, ...result });
  }),
);

router.post(
  '/vaccination-reminder',
  authRequired,
  asyncHandler(async (req, res) => {
    const hospitalId = req.user.hospitalId;
    const hospital = await ensureWhatsappEnabledForHospital(hospitalId);
    const waCfg = await getWhatsappConfigForHospital(hospital || hospitalId);

    const vac = await Vaccination.findOne({ _id: req.body?.vaccinationId, hospitalId });
    if (!vac) return res.status(404).json({ error: 'NOT_FOUND', message: 'Vaccination record not found' });

    const [owner, pet] = await Promise.all([
      Owner.findOne({ _id: vac.ownerId, hospitalId }).lean(),
      Pet.findOne({ _id: vac.petId, hospitalId }).lean(),
    ]);
    const to = normalizePhone(owner?.phone || pet?.phone, waCfg);
    if (!to) return res.status(400).json({ error: 'NO_PHONE', message: 'No valid phone number on file.' });

    const isHuman = hospital?.clinicType === 'human';
    const ownerName = owner?.name || pet?.name || (isHuman ? 'Patient' : 'Pet Parent');
    const petAndVaccine = `${pet?.name || (isHuman ? 'Patient' : 'Your pet')} (${vac.vaccineName || 'Vaccination'})`;
    const dueLabel = vac.nextDueDate ? `due on ${vac.nextDueDate}` : 'due soon';

    try {
      const response = await sendVaccinationDueAlert(to, [ownerName, petAndVaccine, dueLabel], waCfg);
      const messageId = response.messages?.[0]?.id || '';
      vac.reminderSent = true;
      vac.reminderSentAt = new Date();
      vac.whatsappMessageId = messageId;
      vac.whatsappStatus = 'accepted';
      vac.whatsappError = '';
      await vac.save();

      await WhatsappLog.create({
        hospitalId,
        messageId,
        recipient: to,
        ownerName: owner?.name || '',
        petName: pet?.name || '',
        event: 'sent',
        status: 'accepted',
      }).catch(() => {});

      res.json({ success: true, messageId, to });
    } catch (err) {
      if (err.code === 132000 || err.code === 132001) {
        return res.status(400).json({ error: 'TEMPLATE_NOT_APPROVED', message: err.message });
      }
      throw err;
    }
  }),
);

router.post(
  '/vaccination-reminders/run',
  authRequired,
  asyncHandler(async (req, res) => {
    const hospitalId = req.user.hospitalId;
    await ensureWhatsappEnabledForHospital(hospitalId);
    const result = await sendDueVaccinationReminders('manual', new Date(), hospitalId);
    res.json({ success: true, ...result });
  }),
);

router.post(
  '/grooming-pickup',
  authRequired,
  asyncHandler(async (req, res) => {
    const hospitalId = req.user.hospitalId;
    const hospital = await ensureWhatsappEnabledForHospital(hospitalId);
    const waCfg = await getWhatsappConfigForHospital(hospital || hospitalId);

    const appt = await Grooming.findOne({ _id: req.body?.groomingId, hospitalId });
    if (!appt) return res.status(404).json({ error: 'NOT_FOUND', message: 'Grooming appointment not found' });

    const [owner, pet] = await Promise.all([
      appt.ownerId ? Owner.findOne({ _id: appt.ownerId, hospitalId }).lean() : Promise.resolve(null),
      appt.petId ? Pet.findOne({ _id: appt.petId, hospitalId }).lean() : Promise.resolve(null),
    ]);
    const resolvedOwner =
      owner ||
      (pet?.ownerId ? await Owner.findOne({ _id: pet.ownerId, hospitalId }).lean() : null);

    const to = normalizePhone(resolvedOwner?.phone || pet?.phone, waCfg);
    if (!to) return res.status(400).json({ error: 'NO_PHONE', message: 'No valid phone number on file for this pet owner.' });

    const ownerName = resolvedOwner?.name || appt.owner || 'Pet Parent';
    const petName = appt.petName || pet?.name || 'Your pet';
    const readyLabel = `ready for pickup from ${waCfg.clinicName || 'our clinic'}`;

    try {
      const response = await sendGroomingPickupAlert(to, [ownerName, petName, readyLabel], waCfg);
      const messageId = response.messages?.[0]?.id || '';
      appt.pickupNotified = true;
      appt.pickupNotifiedAt = new Date();
      appt.whatsappMessageId = messageId;
      appt.whatsappStatus = 'accepted';
      appt.whatsappError = '';
      await appt.save();

      await WhatsappLog.create({
        hospitalId,
        messageId,
        recipient: to,
        ownerName,
        petName,
        event: 'sent',
        status: 'accepted',
      }).catch(() => {});

      res.json({ success: true, messageId, to });
    } catch (err) {
      if (err.code === 132000 || err.code === 132001) {
        return res.status(400).json({ error: 'TEMPLATE_NOT_APPROVED', message: err.message });
      }
      throw err;
    }
  }),
);

module.exports = router;
