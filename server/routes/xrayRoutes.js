const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { authRequired, staffOnly } = require('../middleware/authMiddleware');
const XrayStudy = require('../models/XrayStudy');

const router = express.Router();
router.use(authRequired, staffOnly);

function cleanStudy(doc, includePdf = false) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  obj.id = obj._id.toString();
  if (!includePdf) {
    obj.hasPdf = Boolean(obj.pdfData);
    delete obj.pdfData;
  } else {
    obj.hasPdf = Boolean(obj.pdfData);
  }
  return obj;
}

function buildStructuredTemplateDraft({ bodyRegion, projection, clinicalHistory, species, isHuman, contrastUsed }) {
  const region = String(bodyRegion || 'Thorax / Chest').trim();
  const rLower = region.toLowerCase();
  const viewText = projection || (isHuman ? 'AP & Lateral' : 'VD & Lateral');
  const patientLabel = isHuman ? 'patient' : `${species || 'patient'}`;
  const historyNote = clinicalHistory ? `Clinical indication: ${clinicalHistory}. ` : '';
  const contrastNote = contrastUsed ? 'Contrast administration performed. ' : '';

  let findings = '';
  let impression = '';
  let recommendations = 'Correlate radiographic findings with physical examination and clinical progression.';

  if (rLower.includes('chest') || rLower.includes('thorax') || rLower.includes('lung')) {
    findings = [
      `Views evaluated: ${viewText} projections of the ${region}. ${historyNote}${contrastNote}`.trim(),
      '- Trachea & Airways: Tracheal lumen is patent with normal dorsal/caudal course.',
      '- Cardiac Silhouette: Cardiac size and contour appear within expected limits (evaluate VHS / cardiothoracic ratio against measurements).',
      '- Pulmonary Parenchyma: Evaluate lung fields for bronchial, interstitial, or alveolar infiltrates, nodules, or hyperinflation.',
      '- Pleural Space & Mediastinum: Costophrenic / costodiaphragmatic angles clear; no gross pleural effusion or pneumothorax noted.',
      '- Thoracic Cage & Diaphragm: Ribs, sternum, and thoracic vertebrae show intact cortical margins; diaphragmatic crus continuous.',
    ].join('\n');
    impression = `Preliminary ${region} radiograph review completed (${viewText}). Confirm lung field opacity and cardiac silhouette measurements before finalizing.`;
  } else if (rLower.includes('abdo') || rLower.includes('pelvis') || rLower.includes('hip') || rLower.includes('gi')) {
    findings = [
      `Views evaluated: ${viewText} projections of the ${region}. ${historyNote}${contrastNote}`.trim(),
      '- Serosal / Peritoneal Detail: Evaluate serosal margin visibility and rule out free peritoneal fluid or pneumoperitoneum.',
      '- Gastrointestinal Tract: Assess gastric and intestinal gas/fluid distension and check for radiopaque foreign material or ileus pattern.',
      '- Solid Organs & Urinary Tract: Review hepatic, splenic, renal, and urinary bladder silhouettes for size, contour, and radiopaque calculi.',
      '- Osseous Pelvis & Hip Joints: Evaluate femoral heads, acetabular coverage, sacroiliac joints, and pelvic symmetry.',
    ].join('\n');
    impression = `Preliminary ${region} study (${viewText}) — verify GI gas pattern, organ silhouettes, and pelvic/hip alignment before finalizing.`;
  } else if (rLower.includes('spine') || rLower.includes('cerv') || rLower.includes('lumb') || rLower.includes('verteb')) {
    findings = [
      `Views evaluated: ${viewText} projections of the ${region}. ${historyNote}${contrastNote}`.trim(),
      '- Vertebral Alignment: Assess spinal column alignment and rule out subluxation, spondylolisthesis, or angular deformity.',
      '- Intervertebral Disc Spaces: Evaluate disc space widths for narrowing, wedging, or mineralized disc material in the canal.',
      '- Vertebral Bodies & Endplates: Check cortical integrity, osteophytes/spondylosis, or lytic/blastic lesions.',
    ].join('\n');
    impression = `Preliminary ${region} spine review (${viewText}). Correlate disc spaces with neurological localization.`;
  } else {
    findings = [
      `Views evaluated: ${viewText} projections of the ${region} (${patientLabel}). ${historyNote}${contrastNote}`.trim(),
      '- Osseous Alignment & Cortices: Trace cortical margins along long bones/joints to rule out fracture lines, periosteal reaction, or dislocation.',
      '- Joint Spaces & Articular Surfaces: Assess joint congruity, subchondral bone, and periarticular osteophytes.',
      '- Soft Tissues: Check surrounding soft tissues for localized swelling, joint effusion, subcutaneous gas, or radiopaque foreign bodies.',
    ].join('\n');
    impression = `Preliminary ${region} musculoskeletal radiograph review (${viewText}). Verify fracture lines / joint alignment using viewer ruler & angle tools before finalizing.`;
  }

  return {
    findings: `[Preliminary Draft — Review & edit before finalizing]\n${findings}`,
    impression,
    recommendations,
    source: 'clinical-template',
  };
}

async function tryPythonXrayAnalyze({ bodyRegion, projection, clinicalHistory, species, isHuman, contrastUsed, imageUrl }) {
  const serviceUrl = process.env.OCR_SERVICE_URL;
  if (!serviceUrl || !imageUrl || !String(imageUrl).startsWith('data:image/')) return null;

  try {
    const resp = await fetch(`${serviceUrl.replace(/\/$/, '')}/analyze-xray`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: imageUrl,
        bodyRegion: bodyRegion || '',
        projection: projection || '',
        clinicalHistory: clinicalHistory || '',
        species: species || '',
        isHuman: Boolean(isHuman),
        contrastUsed: Boolean(contrastUsed),
      }),
      signal: AbortSignal.timeout(45000),
    });
    if (!resp.ok) return null;
    const data = await resp.json().catch(() => null);
    if (data && (data.findings || data.impression)) {
      return data;
    }
  } catch {
    // Fallback gracefully to local structured template if Python service is offline
  }

  return null;
}

router.post(
  '/ai-draft',
  asyncHandler(async (req, res) => {
    const { bodyRegion, projection, clinicalHistory, species, isHuman, contrastUsed, imageUrl } = req.body || {};
    const pyResult = await tryPythonXrayAnalyze({
      bodyRegion,
      projection,
      clinicalHistory,
      species,
      isHuman,
      contrastUsed,
      imageUrl,
    });
    if (pyResult) {
      return res.json(pyResult);
    }
    return res.json(
      buildStructuredTemplateDraft({ bodyRegion, projection, clinicalHistory, species, isHuman, contrastUsed }),
    );
  }),
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const hospitalId = req.user?.hospitalId || 'default';
    const docs = await XrayStudy.find({ hospitalId }, { pdfData: 0 }).sort({ createdAt: -1 }).lean();
    res.json(docs.map((d) => cleanStudy(d, false)));
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const hospitalId = req.user?.hospitalId || 'default';
    const doc = await XrayStudy.findOne({ _id: req.params.id, hospitalId }).lean();
    if (!doc) return res.status(404).json({ error: 'NOT_FOUND', message: 'X-ray study not found' });
    res.json(cleanStudy(doc, true));
  }),
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const hospitalId = req.user?.hospitalId || 'default';
    const body = { ...(req.body || {}) };
    delete body.id;
    delete body._id;
    body.hospitalId = hospitalId;
    if (!body.studyNumber) {
      body.studyNumber = `XRY-${Date.now().toString().slice(-6)}`;
    }
    const created = await XrayStudy.create(body);
    res.status(201).json(cleanStudy(created, false));
  }),
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const hospitalId = req.user?.hospitalId || 'default';
    const body = { ...(req.body || {}) };
    delete body.id;
    delete body._id;
    delete body.hospitalId;
    const updated = await XrayStudy.findOneAndUpdate(
      { _id: req.params.id, hospitalId },
      { $set: body },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) return res.status(404).json({ error: 'NOT_FOUND', message: 'X-ray study not found' });
    res.json(cleanStudy(updated, false));
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const hospitalId = req.user?.hospitalId || 'default';
    const doc = await XrayStudy.findOneAndDelete({ _id: req.params.id, hospitalId });
    if (!doc) return res.status(404).json({ error: 'NOT_FOUND', message: 'X-ray study not found' });
    res.json({ success: true, id: req.params.id });
  }),
);

module.exports = router;
