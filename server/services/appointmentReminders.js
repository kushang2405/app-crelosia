const Appointment = require('../models/Appointment');
const Vaccination = require('../models/Vaccination');
const Owner = require('../models/Owner');
const Pet = require('../models/Pet');
const Config = require('../models/Config');
const Hospital = require('../models/Hospital');
const WhatsappLog = require('../models/WhatsappLog');
const {
  getWhatsappConfigForHospital,
  normalizePhone,
  sendAppointmentReminder,
  sendVaccinationDueAlert,
  resolveReminderTemplate,
} = require('./whatsapp');

const LEAD_MS = 24 * 60 * 60 * 1000;
const CHECK_INTERVAL_MS = 15 * 60 * 1000;
const PENDING_STATUSES = ['Scheduled', 'Rescheduled'];

function localDateKey(date) {
  try {
    return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

function appointmentStart(appt) {
  if (!appt?.date) return new Date(NaN);
  let timeStr = (appt.time || '09:00').trim();
  const match = timeStr.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (match) {
    let hours = parseInt(match[1], 10);
    const mins = match[2];
    const ampm = match[3]?.toUpperCase();
    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    timeStr = `${String(hours).padStart(2, '0')}:${mins}`;
  }
  return new Date(`${appt.date}T${timeStr}:00+05:30`);
}

function getAppointmentTiming(appt, now = new Date()) {
  const todayKey = localDateKey(now);
  const tomorrowKey = localDateKey(new Date(now.getTime() + 86400000));
  const apptDateKey = appt?.date || '';
  const isToday = apptDateKey === todayKey;
  const isTomorrow = apptDateKey === tomorrowKey;

  const timeStr = (appt?.time || '').trim();
  let timeOnly = '';
  const match = timeStr.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (match) {
    let hours = parseInt(match[1], 10);
    const mins = match[2];
    const ampm = match[3] ? match[3].toUpperCase() : hours >= 12 ? 'PM' : 'AM';
    if (!match[3]) {
      if (hours > 12) hours -= 12;
      else if (hours === 0) hours = 12;
    }
    timeOnly = `at ${hours}:${mins} ${ampm}`;
  } else if (timeStr) {
    timeOnly = `at ${timeStr}`;
  }

  const fullLabel = isToday
    ? `today${timeOnly ? ' ' + timeOnly : ''}`
    : isTomorrow
    ? `tomorrow${timeOnly ? ' ' + timeOnly : ''}`
    : `on ${apptDateKey}${timeOnly ? ' ' + timeOnly : ''}`;

  return {
    isToday,
    isTomorrow,
    timeOnly: timeOnly || 'soon',
    fullLabel,
  };
}

async function runHospitalReminders(hospital, source, now, dateKeys, windowEnd) {
  const hospitalId = hospital._id.toString();
  const isHuman = hospital.clinicType === 'human';
  const startTime = Date.now();

  if (hospital.features?.whatsapp === false) {
    return { due: 0, sent: 0, errors: [] };
  }

  const waCfg = await getWhatsappConfigForHospital(hospital);
  if (!waCfg.token || !waCfg.phoneNumberId) {
    return { due: 0, sent: 0, errors: [] };
  }

  const candidates = await Appointment.find({
    hospitalId,
    date: { $in: dateKeys },
    status: { $in: PENDING_STATUSES },
    bookingType: { $nin: ['Walk-in', 'Emergency', 'walk-in', 'emergency'] },
    reminderSentAt: null,
  }).lean();

  const due = candidates.filter((appt) => {
    const bt = (appt.bookingType || '').toLowerCase().trim();
    if (bt === 'walk-in' || bt === 'emergency') return false;
    const start = appointmentStart(appt).getTime();
    return !isNaN(start) && start > now.getTime() && start <= windowEnd.getTime();
  });

  let sent = 0;
  const errors = [];

  for (const appt of due) {
    try {
      const claimed = await Appointment.findOneAndUpdate(
        { _id: appt._id, hospitalId, reminderSentAt: null },
        { $set: { reminderSentAt: new Date(), whatsappStatus: 'sending' } },
        { returnDocument: 'after' },
      );
      if (!claimed) continue;

      const [owner, pet] = await Promise.all([
        Owner.findOne({ _id: appt.ownerId, hospitalId }).lean(),
        Pet.findOne({ _id: appt.petId, hospitalId }).lean(),
      ]);
      const to = normalizePhone(owner?.phone || pet?.phone, waCfg);
      if (!to) {
        await Appointment.updateOne(
          { _id: appt._id },
          { $set: { whatsappStatus: 'failed', whatsappError: 'No phone number on file' } },
        );
        errors.push(`${owner?.name || pet?.name || 'Patient'} has no phone number`);
        continue;
      }

      const timing = getAppointmentTiming(appt, now);
      const activeTemplate = await resolveReminderTemplate(waCfg);

      if (timing.isToday && activeTemplate === 'appointment_reminder_24h') {
        await Appointment.updateOne({ _id: appt._id }, { $set: { reminderSentAt: null, whatsappStatus: '' } });
        continue;
      }

      const message = await sendAppointmentReminder(
        to,
        [owner?.name || pet?.name || (isHuman ? 'Patient' : 'Pet Parent'), pet?.name || (isHuman ? 'your appointment' : 'your pet'), timing.fullLabel],
        timing,
        waCfg,
      );
      const messageId = message.messages?.[0]?.id || '';
      await Appointment.updateOne(
        { _id: appt._id },
        { $set: { whatsappMessageId: messageId, whatsappStatus: 'accepted', whatsappError: '' } },
      );
      await WhatsappLog.create({
        hospitalId,
        appointmentId: String(appt._id),
        messageId,
        recipient: to,
        ownerName: owner?.name || '',
        petName: pet?.name || '',
        event: 'sent',
        status: 'accepted',
      }).catch(() => {});
      sent += 1;
    } catch (err) {
      console.error(`[reminders] Failed for hospital=${hospitalId} appt=${appt._id}:`, err.message);
      await Appointment.updateOne(
        { _id: appt._id },
        { $set: { whatsappStatus: 'failed', whatsappError: err.message || 'Failed to send WhatsApp message' } },
      );
      await WhatsappLog.create({
        hospitalId,
        appointmentId: String(appt._id),
        event: 'failed',
        status: 'failed',
        error: err.message || 'Failed',
      }).catch(() => {});
      errors.push(err.message);
    }
  }

  const runInfo = {
    lastRunAt: new Date(),
    source,
    dueCount: due.length,
    sentCount: sent,
    errorsCount: errors.length,
    durationMs: Date.now() - startTime,
  };

  try {
    await Config.findOneAndUpdate(
      { hospitalId, key: 'reminder_cron_last_run' },
      { $set: { hospitalId, data: runInfo } },
      { upsert: true, returnDocument: 'after' },
    );
  } catch (logErr) {
    console.error('[reminders] Could not save runInfo in Config:', logErr.message);
  }

  return { due: due.length, sent, errors, lastRun: runInfo };
}

async function sendDueReminders(source = 'manual', now = new Date(), targetHospitalId = null) {
  const windowEnd = new Date(now.getTime() + LEAD_MS);
  const dateKeys = [0, 1, 2].map((offset) => localDateKey(new Date(now.getTime() + offset * 86400000)));

  const hospitalFilter = targetHospitalId ? { _id: targetHospitalId, status: 'Active' } : { status: 'Active' };
  const hospitals = await Hospital.find(hospitalFilter).lean();

  let totalDue = 0;
  let totalSent = 0;
  const allErrors = [];
  let lastRun = null;

  for (const h of hospitals) {
    const res = await runHospitalReminders(h, source, now, dateKeys, windowEnd);
    totalDue += res.due;
    totalSent += res.sent;
    if (res.errors.length) allErrors.push(...res.errors);
    if (res.lastRun) lastRun = res.lastRun;
  }

  return { due: totalDue, sent: totalSent, errors: allErrors, lastRun };
}

async function runHospitalVaccinationReminders(hospital, now = new Date()) {
  const hospitalId = hospital._id.toString();
  const isHuman = hospital.clinicType === 'human';
  if (hospital.features?.whatsapp === false) {
    return { due: 0, sent: 0, errors: [] };
  }

  const waCfg = await getWhatsappConfigForHospital(hospital);
  if (!waCfg.token || !waCfg.phoneNumberId) {
    return { due: 0, sent: 0, errors: [] };
  }

  const minKey = localDateKey(new Date(now.getTime() - 30 * 86400000));
  const maxKey = localDateKey(new Date(now.getTime() + 3 * 86400000));

  const due = await Vaccination.find({
    hospitalId,
    status: { $in: ['Pending', 'Scheduled', 'Overdue'] },
    nextDueDate: { $gte: minKey, $lte: maxKey },
    reminderSent: { $ne: true },
  }).lean();

  let sent = 0;
  const errors = [];

  for (const vac of due) {
    try {
      const claimed = await Vaccination.findOneAndUpdate(
        { _id: vac._id, hospitalId, reminderSent: { $ne: true } },
        { $set: { reminderSent: true, reminderSentAt: new Date(), whatsappStatus: 'sending' } },
        { returnDocument: 'after' },
      );
      if (!claimed) continue;

      const [owner, pet] = await Promise.all([
        Owner.findOne({ _id: vac.ownerId, hospitalId }).lean(),
        Pet.findOne({ _id: vac.petId, hospitalId }).lean(),
      ]);
      const to = normalizePhone(owner?.phone || pet?.phone, waCfg);
      if (!to) {
        await Vaccination.updateOne(
          { _id: vac._id },
          { $set: { whatsappStatus: 'failed', whatsappError: 'No phone number on file' } },
        );
        errors.push(`${owner?.name || pet?.name || 'Patient'} has no phone number`);
        continue;
      }

      const ownerName = owner?.name || pet?.name || (isHuman ? 'Patient' : 'Pet Parent');
      const petAndVaccine = `${pet?.name || (isHuman ? 'Patient' : 'Your pet')} (${vac.vaccineName || 'Vaccination'})`;
      const dueLabel = `due on ${vac.nextDueDate}`;

      const message = await sendVaccinationDueAlert(to, [ownerName, petAndVaccine, dueLabel], waCfg);
      const messageId = message.messages?.[0]?.id || '';
      await Vaccination.updateOne(
        { _id: vac._id },
        { $set: { whatsappMessageId: messageId, whatsappStatus: 'accepted', whatsappError: '' } },
      );
      await WhatsappLog.create({
        hospitalId,
        messageId,
        recipient: to,
        ownerName: owner?.name || '',
        petName: pet?.name || '',
        event: 'sent',
        status: 'accepted',
      }).catch(() => {});
      sent += 1;
    } catch (err) {
      await Vaccination.updateOne(
        { _id: vac._id },
        { $set: { reminderSent: false, whatsappStatus: 'failed', whatsappError: err.message || 'Failed' } },
      );
      errors.push(err.message);
    }
  }

  return { due: due.length, sent, errors };
}

async function sendDueVaccinationReminders(source = 'manual', now = new Date(), targetHospitalId = null) {
  const hospitalFilter = targetHospitalId ? { _id: targetHospitalId, status: 'Active' } : { status: 'Active' };
  const hospitals = await Hospital.find(hospitalFilter).lean();

  let totalDue = 0;
  let totalSent = 0;
  const allErrors = [];

  for (const h of hospitals) {
    const res = await runHospitalVaccinationReminders(h, now);
    totalDue += res.due;
    totalSent += res.sent;
    if (res.errors.length) allErrors.push(...res.errors);
  }

  return { due: totalDue, sent: totalSent, errors: allErrors, source };
}

let running = false;

function startReminderJob() {
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await sendDueReminders('interval');
      await sendDueVaccinationReminders('interval');
    } catch (err) {
      console.error('[reminders] Pass failed:', err.message);
    } finally {
      running = false;
    }
  }, CHECK_INTERVAL_MS);
}

module.exports = { startReminderJob, sendDueReminders, sendDueVaccinationReminders };
