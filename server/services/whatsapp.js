const crypto = require('crypto');
const Hospital = require('../models/Hospital');

const GRAPH_URL = 'https://graph.facebook.com/v21.0';
const reminderTemplateCache = new Map();

async function getWhatsappConfigForHospital(hospitalOrId) {
  let hospital = null;
  if (hospitalOrId && typeof hospitalOrId === 'object' && hospitalOrId.whatsappConfig !== undefined) {
    hospital = hospitalOrId;
  } else if (typeof hospitalOrId === 'string' && hospitalOrId && hospitalOrId !== 'default' && hospitalOrId !== '__platform__') {
    hospital = await Hospital.findById(hospitalOrId).lean().catch(() => null);
  }
  if (!hospital && (!hospitalOrId || hospitalOrId === 'default')) {
    hospital = await Hospital.findOne({ isDefault: true }).lean().catch(() => null);
  }

  const cfg = hospital?.whatsappConfig || {};
  const allowEnvFallback = !hospital || Boolean(hospital.isDefault);

  return {
    hospitalId: hospital?._id ? hospital._id.toString() : typeof hospitalOrId === 'string' ? hospitalOrId : 'default',
    clinicName: hospital?.name || 'Crelosia Clinic',
    clinicType: hospital?.clinicType || 'veterinary',
    token: (cfg.accessToken || (allowEnvFallback ? process.env.WHATSAPP_ACCESS_TOKEN : '') || '').trim(),
    phoneNumberId: (cfg.phoneNumberId || (allowEnvFallback ? process.env.WHATSAPP_PHONE_NUMBER_ID : '') || '').trim(),
    wabaId: (cfg.businessAccountId || (allowEnvFallback ? process.env.WHATSAPP_BUSINESS_ACCOUNT_ID : '') || '').trim(),
    appSecret: (cfg.appSecret || (allowEnvFallback ? process.env.WHATSAPP_APP_SECRET : '') || '').trim(),
    verifyToken: (cfg.verifyToken || (allowEnvFallback ? process.env.WHATSAPP_VERIFY_TOKEN : '') || '').trim(),
    defaultCountryCode: (cfg.defaultCountryCode || (allowEnvFallback ? process.env.WHATSAPP_DEFAULT_COUNTRY_CODE : '') || '91').trim(),
    reminderTemplateName: (
      cfg.reminderTemplateName ||
      (allowEnvFallback ? process.env.WHATSAPP_REMINDER_TEMPLATE_NAME || process.env.WHATSAPP_REMINDER_TEMPLATE : '') ||
      'appointment_reminder_24h'
    ).trim(),
    vaccineTemplateName: (
      cfg.vaccineTemplateName ||
      (allowEnvFallback ? process.env.WHATSAPP_VACCINE_TEMPLATE_NAME || process.env.WHATSAPP_VACCINE_TEMPLATE : '') ||
      'vaccine_due_reminder'
    ).trim(),
    groomingTemplateName: (
      cfg.groomingTemplateName ||
      (allowEnvFallback ? process.env.WHATSAPP_GROOMING_TEMPLATE_NAME || process.env.WHATSAPP_GROOMING_TEMPLATE : '') ||
      'grooming_pickup_ready'
    ).trim(),
    prescriptionTemplateName: (
      cfg.prescriptionTemplateName ||
      (allowEnvFallback ? process.env.WHATSAPP_PRESCRIPTION_TEMPLATE_NAME || process.env.WHATSAPP_PRESCRIPTION_TEMPLATE : '') ||
      'crelosia_prescription'
    ).trim(),
    reportTemplateName: (
      cfg.reportTemplateName ||
      (allowEnvFallback ? process.env.WHATSAPP_REPORT_TEMPLATE_NAME || process.env.WHATSAPP_REPORT_TEMPLATE : '') ||
      'pet_report'
    ).trim(),
    certificateTemplateName: (
      cfg.certificateTemplateName ||
      (allowEnvFallback ? process.env.WHATSAPP_CERTIFICATE_TEMPLATE_NAME || process.env.WHATSAPP_CERTIFICATE_TEMPLATE : '') ||
      'pet_certificate'
    ).trim(),
    templateLanguage: (cfg.templateLanguage || (allowEnvFallback ? process.env.WHATSAPP_TEMPLATE_LANGUAGE : '') || 'en').trim(),
  };
}

function assertConfigured(waConfig) {
  const token = waConfig?.token;
  const phoneNumberId = waConfig?.phoneNumberId;
  if (!token || !phoneNumberId) {
    throw Object.assign(
      new Error('WhatsApp is not connected for this clinic yet. Configure the Meta WhatsApp credentials in Super Admin.'),
      { status: 503, code: 'WHATSAPP_NOT_CONFIGURED' },
    );
  }
  return { token, phoneNumberId };
}

function normalizePhone(raw, waConfig = null) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  const countryCode = String(waConfig?.defaultCountryCode || process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || '91').replace(/\D/g, '');
  if (countryCode && digits.length <= 10) return `${countryCode}${digits.replace(/^0+/, '')}`;
  return digits;
}

async function graphRequest(path, init = {}, waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const { token } = assertConfigured(cfg);
  const res = await fetch(`${GRAPH_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(body.error?.message || `WhatsApp request failed (${res.status})`), {
      status: 502,
      code: body.error?.code,
    });
  }
  return body;
}

async function sendMessage(payload, waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const { phoneNumberId } = assertConfigured(cfg);
  return graphRequest(
    `/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
    },
    cfg,
  );
}

async function findTemplateInWaba(templateName, waConfig = null) {
  try {
    const cfg = waConfig || (await getWhatsappConfigForHospital(null));
    const wabaId = cfg.wabaId;
    if (!wabaId) return null;
    const res = await graphRequest(`/${wabaId}/message_templates?limit=100&fields=name,status,language,id`, {}, cfg);
    const matches = (res.data || []).filter((t) => t.name === templateName);
    return {
      wabaId,
      matches,
      all: (res.data || []).map((t) => `${t.name} (${t.language}: ${t.status})`),
    };
  } catch {
    return null;
  }
}

async function sendTemplateMessageWithFallback(payloadBuilder, templateName = 'template', waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const configuredLang = cfg.templateLanguage || 'en';
  const candidates = [...new Set([configuredLang, 'en', 'en_US', 'en_GB', 'en_IN'])].filter(Boolean);

  let lastErr;
  for (const lang of candidates) {
    try {
      return await sendMessage(payloadBuilder(lang), cfg);
    } catch (err) {
      lastErr = err;
      if (err.code === 132000 || err.code === 132001 || /language|translation|template/i.test(err.message)) {
        continue;
      }
      throw err;
    }
  }

  if (lastErr && (lastErr.code === 132000 || lastErr.code === 132001)) {
    const wabaInfo = await findTemplateInWaba(templateName, cfg);
    if (wabaInfo) {
      if (wabaInfo.matches.length > 0) {
        for (const m of wabaInfo.matches) {
          if (m.status === 'APPROVED' || m.status === 'ACTIVE') {
            try {
              return await sendMessage(payloadBuilder(m.language), cfg);
            } catch (retryErr) {
              lastErr = retryErr;
            }
          } else {
            const statusErr = new Error(
              `Template '${templateName}' exists in WhatsApp Business Account (${wabaInfo.wabaId}), ` +
              `but its current status is '${m.status}'. Meta Cloud API requires 'APPROVED' status before messages can be sent.`,
            );
            statusErr.code = 132001;
            statusErr.status = 400;
            throw statusErr;
          }
        }
      } else {
        const notFoundErr = new Error(
          `Template '${templateName}' was NOT found in WhatsApp Business Account (${wabaInfo.wabaId}). ` +
          `Active templates in this WABA: [${wabaInfo.all.join(', ') || 'None'}]. ` +
          `Please ensure the template was created under WABA ID ${wabaInfo.wabaId} in Meta WhatsApp Manager.`,
        );
        notFoundErr.code = 132001;
        notFoundErr.status = 400;
        throw notFoundErr;
      }
    }

    const enriched = new Error(
      `Meta WhatsApp API (#132001): Template '${templateName}' was not found in language (${candidates.join(', ')}). ` +
      `Ensure the template is Submitted and has status 'APPROVED' in Meta WhatsApp Manager under this account.`,
    );
    enriched.code = lastErr.code;
    enriched.status = 400;
    throw enriched;
  }
  throw lastErr;
}

async function uploadPdfMedia(pdfBuffer, filename, waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const { phoneNumberId } = assertConfigured(cfg);
  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('file', new Blob([pdfBuffer], { type: 'application/pdf' }), filename || 'document.pdf');
  const upload = await graphRequest(`/${phoneNumberId}/media`, { method: 'POST', body: form }, cfg);
  if (!upload?.id) {
    throw Object.assign(new Error('Failed to upload PDF document to WhatsApp.'), { status: 502 });
  }
  return upload.id;
}

async function sendPdfDocument(to, pdfBuffer, filename, caption, waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const mediaId = await uploadPdfMedia(pdfBuffer, filename, cfg);
  return sendMessage({ to, type: 'document', document: { id: mediaId, filename, caption } }, cfg);
}

async function sendDocumentTemplate(to, { templateName, pdfBuffer, filename, bodyParameters }, waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const name = templateName || cfg.reportTemplateName || 'pet_report';
  const mediaId = await uploadPdfMedia(pdfBuffer, filename, cfg);

  const payloadBuilder = (lang) => ({
    to,
    type: 'template',
    recipient_type: 'individual',
    template: {
      name,
      language: { code: lang },
      components: [
        {
          type: 'header',
          parameters: [
            {
              type: 'document',
              document: {
                id: mediaId,
                filename: filename || 'document.pdf',
              },
            },
          ],
        },
        {
          type: 'body',
          parameters: (bodyParameters || []).map((text) => ({ type: 'text', text: String(text || '—') })),
        },
      ],
    },
  });

  const response = await sendTemplateMessageWithFallback(payloadBuilder, name, cfg);
  if (!response.messages?.[0]?.id) {
    throw Object.assign(new Error('WhatsApp accepted the request without returning a message ID.'), {
      status: 502,
      code: 'WHATSAPP_MESSAGE_ID_MISSING',
    });
  }
  return response;
}

async function resolveReminderTemplate(waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  if (cfg.reminderTemplateName && cfg.reminderTemplateName !== 'appointment_reminder_24h') {
    return cfg.reminderTemplateName;
  }

  const cacheKey = cfg.wabaId || cfg.hospitalId || 'default';
  const cached = reminderTemplateCache.get(cacheKey);
  const now = Date.now();
  if (cached && now < cached.expiry) {
    return cached.template;
  }

  try {
    if (cfg.wabaId) {
      const res = await graphRequest(`/${cfg.wabaId}/message_templates?name=appointment_reminder&fields=name,status,language`, {}, cfg);
      const matches = (res.data || []).filter((t) => t.name === 'appointment_reminder');
      const isApproved = matches.some((m) => m.status === 'APPROVED' || m.status === 'ACTIVE');
      if (isApproved) {
        reminderTemplateCache.set(cacheKey, { template: 'appointment_reminder', expiry: now + 60 * 1000 });
        return 'appointment_reminder';
      }
    }
  } catch {}

  const fallback = cfg.reminderTemplateName || 'appointment_reminder_24h';
  reminderTemplateCache.set(cacheKey, { template: fallback, expiry: now + 60 * 1000 });
  return fallback;
}

async function sendAppointmentReminder(to, parameters, timing = null, waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const templateName = await resolveReminderTemplate(cfg);

  let finalParameters = parameters;
  if (templateName === 'appointment_reminder') {
    const label = timing?.fullLabel || parameters[2] || 'soon';
    finalParameters = [parameters[0], parameters[1], label];
  } else {
    let timeLabel = timing?.timeOnly || parameters[2] || 'soon';
    timeLabel = String(timeLabel).replace(/^(today|tomorrow)\s*/i, '');
    finalParameters = [parameters[0], parameters[1], timeLabel || 'soon'];
  }

  const payloadBuilder = (lang) => ({
    to,
    type: 'template',
    recipient_type: 'individual',
    template: {
      name: templateName,
      language: { code: lang },
      components: [
        {
          type: 'body',
          parameters: finalParameters.map((text) => ({ type: 'text', text: String(text || '—') })),
        },
      ],
    },
  });

  const response = await sendTemplateMessageWithFallback(payloadBuilder, templateName, cfg);
  if (!response.messages?.[0]?.id) {
    throw Object.assign(new Error('WhatsApp accepted the request without returning a message ID, so delivery could not be confirmed.'), {
      status: 502,
      code: 'WHATSAPP_MESSAGE_ID_MISSING',
    });
  }
  return response;
}

async function sendBodyTemplate(to, templateNames, parameters, waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const candidates = [...new Set((Array.isArray(templateNames) ? templateNames : [templateNames]).filter(Boolean))];
  let lastErr;
  for (const templateName of candidates) {
    const payloadBuilder = (lang) => ({
      to,
      type: 'template',
      recipient_type: 'individual',
      template: {
        name: templateName,
        language: { code: lang },
        components: [
          {
            type: 'body',
            parameters: (parameters || []).map((text) => ({ type: 'text', text: String(text || '—') })),
          },
        ],
      },
    });
    try {
      const response = await sendTemplateMessageWithFallback(payloadBuilder, templateName, cfg);
      if (!response.messages?.[0]?.id) {
        throw Object.assign(new Error('WhatsApp accepted the request without returning a message ID, so delivery could not be confirmed.'), {
          status: 502,
          code: 'WHATSAPP_MESSAGE_ID_MISSING',
        });
      }
      return response;
    } catch (err) {
      lastErr = err;
      if (err.code === 132000 || err.code === 132001) continue;
      throw err;
    }
  }
  throw lastErr;
}

async function sendVaccinationDueAlert(to, parameters, waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const primary = cfg.vaccineTemplateName || 'vaccine_due_reminder';
  return sendBodyTemplate(to, [primary, 'appointment_reminder'], parameters, cfg);
}

async function sendGroomingPickupAlert(to, parameters, waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const primary = cfg.groomingTemplateName || 'grooming_pickup_ready';
  return sendBodyTemplate(to, [primary, 'appointment_reminder'], parameters, cfg);
}

async function checkTemplatesStatus(waConfig = null) {
  const cfg = waConfig || (await getWhatsappConfigForHospital(null));
  const { phoneNumberId } = assertConfigured(cfg);
  const wabaId = cfg.wabaId;
  let phoneData = { display_phone_number: 'Not fetched', verified_name: cfg.clinicName };
  try {
    const p = await graphRequest(`/${phoneNumberId}?fields=id,display_phone_number,verified_name`, {}, cfg);
    if (p.id) phoneData = p;
  } catch {}

  if (!wabaId) {
    return {
      success: false,
      wabaId: '',
      phone: phoneData.display_phone_number,
      verifiedName: phoneData.verified_name,
      error: 'WhatsApp Business Account ID (WABA ID) is not configured for this hospital.',
    };
  }

  let templateList = [];
  try {
    const res = await graphRequest(`/${wabaId}/message_templates?limit=100&fields=name,status,language,category`, {}, cfg);
    templateList = res.data || [];
  } catch (err) {
    return {
      success: false,
      wabaId,
      phone: phoneData.display_phone_number,
      error: `Could not fetch templates from WABA ${wabaId}: ${err.message}`,
    };
  }

  const expected = [
    { key: 'reminder_24h', name: cfg.reminderTemplateName || 'appointment_reminder_24h' },
    { key: 'reminder_dynamic', name: 'appointment_reminder' },
    { key: 'vaccine_due', name: cfg.vaccineTemplateName || 'vaccine_due_reminder' },
    { key: 'grooming_pickup', name: cfg.groomingTemplateName || 'grooming_pickup_ready' },
    { key: 'prescription', name: cfg.prescriptionTemplateName || 'crelosia_prescription' },
    { key: 'report', name: cfg.reportTemplateName || 'pet_report' },
    { key: 'certificate', name: cfg.certificateTemplateName || 'pet_certificate' },
  ];

  const results = expected.map((exp) => {
    const matches = templateList.filter((t) => t.name === exp.name);
    return {
      key: exp.key,
      expectedName: exp.name,
      found: matches.length > 0,
      variants: matches.map((m) => ({
        status: m.status,
        language: m.language,
        category: m.category,
      })),
    };
  });

  return {
    success: true,
    wabaId,
    phone: phoneData.display_phone_number,
    verifiedName: phoneData.verified_name,
    expectedTemplates: results,
    allTemplatesCount: templateList.length,
    templates: templateList.map((t) => ({ name: t.name, status: t.status, language: t.language })),
  };
}

function verifyWebhookSignature(rawBody, signature, waConfig = null) {
  const secret = waConfig?.appSecret || process.env.WHATSAPP_APP_SECRET;
  if (!secret || !rawBody || typeof signature !== 'string') return false;
  const expected = Buffer.from(`sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`);
  const received = Buffer.from(signature);
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

module.exports = {
  getWhatsappConfigForHospital,
  normalizePhone,
  sendPdfDocument,
  sendDocumentTemplate,
  sendAppointmentReminder,
  sendVaccinationDueAlert,
  sendGroomingPickupAlert,
  resolveReminderTemplate,
  checkTemplatesStatus,
  verifyWebhookSignature,
};
