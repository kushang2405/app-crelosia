import re
import cv2
import numpy as np

from ocr_engine import read_detections


_KVP_RE = re.compile(r'(\d{2,3}(?:\.\d+)?)\s*kvp?\b', re.IGNORECASE)
_MAS_RE = re.compile(r'(\d{1,3}(?:\.\d+)?)\s*mas\b', re.IGNORECASE)
_VIEW_RE = re.compile(r'\b(AP|PA|VD|DV|LAT|LATERAL|OBLIQUE|OPG)\b', re.IGNORECASE)
_LAT_RE = re.compile(r'^(R|L|RIGHT|LEFT)$', re.IGNORECASE)


def _extract_ocr_markers(image: np.ndarray) -> dict:
    detections = read_detections(image)
    raw_texts = []
    laterality = []
    views = []
    kvp = ''
    mas = ''

    for det in detections:
        txt = str(det.get('text', '')).strip()
        score = float(det.get('score', 0.0) or 0.0)
        if not txt or score < 0.60:
            continue
        raw_texts.append(txt)

        if _LAT_RE.match(txt):
            mark = 'R' if txt.upper().startswith('R') else 'L'
            if mark not in laterality:
                laterality.append(mark)

        for vm in _VIEW_RE.findall(txt):
            v_up = vm.upper()
            if v_up not in views:
                views.append(v_up)

        if not kvp:
            km = _KVP_RE.search(txt)
            if km:
                kvp = km.group(1)

        if not mas:
            mm = _MAS_RE.search(txt)
            if mm:
                mas = mm.group(1)

    filtered_labels = [t for t in raw_texts if len(t) >= 2 or t.upper() in ('R', 'L')][:10]
    return {
        'laterality': laterality,
        'views': views,
        'kvp': kvp,
        'mas': mas,
        'rawLabels': filtered_labels,
    }


def _compute_image_metrics(image: np.ndarray) -> dict:
    h, w = image.shape[:2]
    # Use maximum channel-blended luminance so blue-tinted scanned X-ray films preserve bone/mediastinal brightness
    gray_std = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    gray_max = np.max(image, axis=2)
    gray = cv2.addWeighted(gray_std, 0.55, gray_max, 0.45, 0)

    # Focus inside inner 88% to ignore black borders/frames on photographed films
    y1, y2 = int(h * 0.06), max(int(h * 0.94), int(h * 0.06) + 1)
    x1, x2 = int(w * 0.06), max(int(w * 0.94), int(w * 0.06) + 1)
    roi = gray[y1:y2, x1:x2]

    mean_val = float(np.mean(roi))
    std_val = float(np.std(roi))
    p5 = float(np.percentile(roi, 5))
    p95 = float(np.percentile(roi, 95))
    dyn_range = max(0.0, p95 - p5)
    dark_clip = float(np.mean(roi <= 12) * 100.0)
    bright_clip = float(np.mean(roi >= 245) * 100.0)

    if mean_val < 52:
        exposure_status = 'Underexposed (Dark)'
    elif mean_val > 200:
        exposure_status = 'Overexposed (Bright)'
    elif dyn_range < 75:
        exposure_status = 'Low Contrast (Flat)'
    else:
        exposure_status = 'Good Exposure & Contrast'

    lap_var = float(cv2.Laplacian(roi, cv2.CV_64F).var())
    if lap_var >= 110:
        sharpness_status = 'Sharp'
    elif lap_var >= 35:
        sharpness_status = 'Moderate'
    else:
        sharpness_status = 'Soft / Motion Blur Suspected'

    # Left vs Right anatomical field density comparison (center 70% x 76%)
    cy1, cy2 = int(h * 0.12), max(int(h * 0.88), int(h * 0.12) + 1)
    cx1, cx_mid, cx2 = int(w * 0.15), int(w * 0.50), max(int(w * 0.85), int(w * 0.15) + 2)
    left_half = gray[cy1:cy2, cx1:cx_mid]
    right_half = gray[cy1:cy2, cx_mid:cx2]
    left_mean = float(np.mean(left_half)) if left_half.size else mean_val
    right_mean = float(np.mean(right_half)) if right_half.size else mean_val
    asymmetry_pct = abs(left_mean - right_mean) / max(left_mean, right_mean, 1.0) * 100.0

    # Adaptive high-radiopacity zone (bone/spine/heart/implants relative to film peak)
    dense_thresh = max(175.0, min(225.0, p95 * 0.86))
    dense_pct = float(np.mean(roi >= dense_thresh) * 100.0)

    # Structural edge definition
    edges = cv2.Canny(cv2.GaussianBlur(roi, (5, 5), 0), 40, 120)
    edge_density_pct = float(np.mean(edges > 0) * 100.0)

    return {
        'width': int(w),
        'height': int(h),
        'exposureStatus': exposure_status,
        'sharpnessStatus': sharpness_status,
        'meanIntensity': round(mean_val, 1),
        'contrastStd': round(std_val, 1),
        'dynamicRange': round(dyn_range, 1),
        'darkClipPct': round(dark_clip, 1),
        'brightClipPct': round(bright_clip, 1),
        'sharpnessScore': round(lap_var, 1),
        'leftMean': round(left_mean, 1),
        'rightMean': round(right_mean, 1),
        'asymmetryPct': round(asymmetry_pct, 1),
        'denseHighlightPct': round(dense_pct, 1),
        'edgeDensityPct': round(edge_density_pct, 1),
    }


def _region_checklist(body_region: str, projection: str, clinical_history: str, species: str, is_human: bool, contrast_used: bool) -> tuple[list[str], str, str]:
    region = (body_region or 'Thorax / Chest').strip()
    r_lower = region.lower()
    view_txt = projection or ('PA / AP' if is_human else 'VD / Lateral')
    patient_txt = 'Human' if is_human else (species or 'Patient')
    history_note = f' Indication: {clinical_history.strip()}.' if clinical_history and clinical_history.strip() else ''
    contrast_note = ' Contrast administered.' if contrast_used else ''

    if any(k in r_lower for k in ('chest', 'thorax', 'lung')):
        lines = [
            f'- Region / View: {region} ({view_txt}, {patient_txt}).{history_note}{contrast_note}',
            '- Airways & Trachea: Assess tracheal lumen patency and midline position.',
            '- Cardiac Silhouette: Evaluate cardiac size/contour (measure VHS / cardiothoracic ratio in viewer).',
            '- Lung Fields & Pleura: Check bilateral lung fields for interstitial/alveolar opacity, nodules, or pleural effusion/pneumothorax.',
            '- Diaphragm & Ribs: Verify intact diaphragmatic margins and thoracic rib cage.',
        ]
        impression = f'Preliminary imaging screening completed for {region} ({view_txt}). Clinician verification required for lung fields and cardiac silhouette.'
        rec = 'Use Window Presets (Chest / Lung or Bone) and side-by-side Compare view in the X-Ray viewer before finalizing.'
    elif any(k in r_lower for k in ('abdo', 'pelvis', 'hip', 'gi')):
        lines = [
            f'- Region / View: {region} ({view_txt}, {patient_txt}).{history_note}{contrast_note}',
            '- Peritoneal Detail & GI Tract: Assess serosal detail, gastric/intestinal gas pattern, and radiopaque foreign material.',
            '- Liver, Kidneys & Bladder: Review organ silhouettes and check for radiopaque calculi.',
            '- Pelvis & Hips: Evaluate femoral heads, acetabular coverage, and pelvic symmetry (use 3-pt Angle tool for hip/Norberg angle).',
        ]
        impression = f'Preliminary imaging screening completed for {region} ({view_txt}). Clinician confirmation required for visceral and pelvic structures.'
        rec = 'Correlate with ultrasonography, lab diagnostics, or orthogonal follow-up views if indicated.'
    elif any(k in r_lower for k in ('spine', 'cerv', 'lumb', 'verteb')):
        lines = [
            f'- Region / View: {region} ({view_txt}, {patient_txt}).{history_note}{contrast_note}',
            '- Spinal Alignment: Verify vertebral column alignment and rule out subluxation.',
            '- Disc Spaces & Endplates: Check intervertebral disc spaces for narrowing, wedging, or mineralized disc material.',
        ]
        impression = f'Preliminary imaging screening completed for {region} ({view_txt}). Correlate intervertebral spaces with neurological findings.'
        rec = 'Use Zoom, Invert, and Ruler tools in the X-Ray viewer to inspect disc spaces closely.'
    else:
        lines = [
            f'- Region / View: {region} ({view_txt}, {patient_txt}).{history_note}{contrast_note}',
            '- Bone Cortices & Alignment: Trace cortical outlines for fracture lines, periosteal reaction, or joint luxation.',
            '- Joint Spaces & Soft Tissue: Assess articular congruity, swelling, or radiopaque foreign bodies.',
        ]
        impression = f'Preliminary imaging screening completed for {region} ({view_txt}). Use Ruler & 3-pt Angle tools to confirm bone/joint alignment.'
        rec = 'Compare contralateral limb or post-treatment follow-up radiograph if trauma is suspected.'

    return lines, impression, rec


def analyze_xray_image(
    image: np.ndarray,
    body_region: str = '',
    projection: str = '',
    clinical_history: str = '',
    species: str = '',
    is_human: bool = False,
    contrast_used: bool = False,
) -> dict:
    metrics = _compute_image_metrics(image)
    ocr_markers = _extract_ocr_markers(image)

    asym = metrics['asymmetryPct']
    if asym >= 12.0:
        brighter_side = 'Image-Left (approx. anatomical Right)' if metrics['leftMean'] > metrics['rightMean'] else 'Image-Right (approx. anatomical Left)'
        asym_line = f'- L/R Radiopacity Balance: {asym}% asymmetry detected ({brighter_side} appears denser — inspect for effusion, consolidation, rotation, or positioning).'
    else:
        asym_line = f'- L/R Radiopacity Balance: Symmetric ({asym}% left/right field density variance).'

    dense_line = f"- High-Radiopacity Field Coverage: {metrics['denseHighlightPct']}% (dense bone, mediastinum, contrast, or hardware)."

    marker_bits = []
    if ocr_markers['laterality']:
        marker_bits.append(f"Laterality: {', '.join(ocr_markers['laterality'])}")
    if ocr_markers['views']:
        marker_bits.append(f"View: {', '.join(ocr_markers['views'])}")
    if ocr_markers['kvp']:
        marker_bits.append(f"kVp: {ocr_markers['kvp']}")
    if ocr_markers['mas']:
        marker_bits.append(f"mAs: {ocr_markers['mas']}")
    if not marker_bits and ocr_markers['rawLabels']:
        marker_bits.append(f"Film Labels: {', '.join(ocr_markers['rawLabels'][:5])}")

    marker_summary = ' | '.join(marker_bits) if marker_bits else 'No burned-in film markers detected'

    checklist_lines, base_impression, recommendations = _region_checklist(
        body_region, projection, clinical_history, species, is_human, contrast_used
    )

    findings = '\n'.join([
        '[Automated Radiograph Screening & Draft Findings — Clinician Verification Required]',
        f"- Image Quality: {metrics['exposureStatus']} | Sharpness: {metrics['sharpnessStatus']} ({metrics['width']}x{metrics['height']}px, dynamic range {metrics['dynamicRange']})",
        asym_line,
        dense_line,
        f'- Film Marker Detection: {marker_summary}',
        '',
        'Clinical Checklist:',
        *checklist_lines,
    ])

    quality_flag = ''
    if metrics['exposureStatus'] != 'Good Exposure & Contrast' or metrics['sharpnessStatus'].startswith('Soft'):
        quality_flag = f" Image quality note: {metrics['exposureStatus']}, {metrics['sharpnessStatus']}."
    if asym >= 12.0:
        quality_flag += f" Radiopacity asymmetry ({asym}%) noted across left/right fields."

    return {
        'metrics': metrics,
        'ocrMarkers': ocr_markers,
        'findings': findings,
        'impression': f"{base_impression}{quality_flag}".strip(),
        'recommendations': recommendations,
        'source': 'radiograph-analyzer',
    }
