#!/usr/bin/env python3
"""FastAPI/OpenCV handwriting analysis and backward-compatible CLI."""

import base64
import io
import json
import math
import os
import sys
from typing import Optional

import cv2
import numpy as np
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

app = FastAPI(title="Dyslexia Detect Handwriting Analysis")


def decode_image(raw: bytes):
    arr = np.frombuffer(raw, dtype=np.uint8)
    image = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("Could not decode image")
    return image


def analyze(image, target_letter: str) -> dict:
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    height, width = gray.shape[:2]
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    _, threshold = cv2.threshold(
        blurred, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU
    )

    ink_pixels = int(np.count_nonzero(threshold))
    total_pixels = max(1, height * width)
    ink_density = float(ink_pixels / total_pixels)
    laplacian_variance = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    contrast = float(np.std(gray))

    contours, _ = cv2.findContours(
        threshold, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )
    boxes = []
    solidities = []
    for contour in contours:
        area = float(cv2.contourArea(contour))
        if area < 18:
            continue
        x, y, box_width, box_height = cv2.boundingRect(contour)
        boxes.append((x, y, box_width, box_height, area))
        hull_area = max(1.0, float(cv2.contourArea(cv2.convexHull(contour))))
        solidities.append(min(1.0, area / hull_area))

    boxes.sort(key=lambda box: (box[1], box[0]))
    if ink_pixels < 25:
        return {
            "status": "completed",
            "opencvReady": True,
            "pipeline": f"opencv-{cv2.__version__}",
            "preprocessingSteps": ["grayscale", "gaussian_blur", "otsu_threshold", "laplacian_quality"],
            "measurements": {
                "image_width_px": width,
                "image_height_px": height,
                "laplacian_variance": laplacian_variance,
                "contrast_stddev": contrast,
                "ink_pixel_count": ink_pixels,
                "ink_density": round(ink_density, 6),
                "stroke_thickness_px": None,
                "character_spacing_px": None,
                "character_spacing_px_cv": None,
                "word_spacing_px": None,
                "baseline_drift_px": None,
                "baseline_drift_px_cv": None,
                "letter_height_mean_px": None,
                "letter_height_stddev_px": None,
                "letter_height_cv": None,
                "contour_count": 0,
                "mean_contour_solidity": None,
                "estimated_slant_degrees": None,
            },
            "measurementAvailability": {
                "letter_size": False,
                "letter_size_consistency": False,
                "character_spacing": False,
                "word_spacing": False,
                "line_alignment": False,
                "stroke_thickness": False,
                "letter_contours": False,
                "mirror_indicator": False,
            },
            "reversalDetected": None,
            "smoothnessPct": None,
            "feedbackText": "Very little handwriting ink was detected. No reliable handwriting measurements can be calculated.",
            "model": {"available": False, "prediction": None, "confidence": None, "version": None},
        }

    boxes.sort(key=lambda box: (box[1] // max(20, height // 12), box[0]))
    y_centers = np.array([box[1] + box[3] / 2.0 for box in boxes])
    x_centers = np.array([box[0] + box[2] / 2.0 for box in boxes])
    line_slope = 0.0
    baseline_drift_px = None
    if len(boxes) >= 2 and np.ptp(x_centers) > 5:
        line_slope = float(np.polyfit(x_centers, y_centers, 1)[0])
        drift_values = y_centers - (np.mean(y_centers) + line_slope * (x_centers - np.mean(x_centers)))
        baseline_drift_px = float(np.std(drift_values))
    elif len(boxes) == 1:
        baseline_drift_px = 0.0

    heights = np.array([box[3] for box in boxes], dtype=np.float64)
    mean_height = float(np.mean(heights))
    height_std = float(np.std(heights))
    height_cv = height_std / mean_height if mean_height > 0 else None

    gaps = [
        max(0.0, float(boxes[i + 1][0] - (boxes[i][0] + boxes[i][2])))
        for i in range(len(boxes) - 1)
        if boxes[i + 1][1] < boxes[i][1] + boxes[i][3] * 1.5
    ]
    character_spacing = float(np.mean(gaps)) if gaps else None
    character_spacing_cv = float(np.std(gaps) / character_spacing) if gaps and character_spacing and character_spacing > 0 else None
    word_spacing = None
    if len(gaps) >= 2:
        word_threshold = float(np.median(gaps)) * 1.8
        large_gaps = [gap for gap in gaps if gap > word_threshold]
        word_spacing = float(np.mean(large_gaps)) if large_gaps else None

    distance = cv2.distanceTransform(threshold, cv2.DIST_L2, 5)
    stroke_thickness = float(np.median(distance[threshold > 0]) * 2.0) if ink_pixels else None

    moments = cv2.moments(threshold)
    mu20 = float(moments.get("mu20", 0.0))
    mu02 = float(moments.get("mu02", 0.0))
    mu11 = float(moments.get("mu11", 0.0))
    slant_rad = 0.5 * math.atan2(2.0 * mu11, max(1e-6, mu20 - mu02))
    estimated_slant = float(math.degrees(slant_rad))

    ys_ink, xs_ink = np.where(threshold > 0)
    mid_x = (float(np.min(xs_ink)) + float(np.max(xs_ink))) / 2.0
    left_ink = int(np.sum(xs_ink < mid_x))
    right_ink = int(np.sum(xs_ink >= mid_x))
    target = target_letter.strip().lower()
    reversal_detected = None
    if target in ("b", "p") or target in ("d", "q"):
        reversal_detected = (
            (target in ("b", "p") and left_ink > right_ink * 1.45)
            or (target in ("d", "q") and right_ink > left_ink * 1.45)
        )

    mean_solidity = float(np.mean(solidities)) if solidities else None
    feedback = f"Measured {len(boxes)} contour component(s) for target '{target_letter}'. "
    if reversal_detected is True:
        feedback += f"A possible mirror-orientation asymmetry was detected for '{target_letter}', not a diagnosis."
    elif reversal_detected is False:
        feedback += f"No strong mirror-orientation asymmetry was detected for '{target_letter}'."
    else:
        feedback += "Mirror orientation could not be assessed reliably for this target."

    return {
        "status": "completed",
        "opencvReady": True,
        "pipeline": f"opencv-{cv2.__version__}",
        "preprocessingSteps": [
            "grayscale",
            "gaussian_blur_5x5",
            "otsu_threshold",
            "distance_transform",
            "find_contours",
            "bounding_rectangles",
            "image_moments",
        ],
        "measurements": {
            "image_width_px": width,
            "image_height_px": height,
            "laplacian_variance": round(laplacian_variance, 3),
            "contrast_stddev": round(contrast, 3),
            "ink_pixel_count": ink_pixels,
            "ink_density": round(ink_density, 6),
            "stroke_thickness_px": round(stroke_thickness, 3) if stroke_thickness is not None else None,
            "character_spacing_px": round(character_spacing, 3) if character_spacing is not None else None,
            "character_spacing_px_cv": round(character_spacing_cv, 6) if character_spacing_cv is not None else None,
            "word_spacing_px": round(word_spacing, 3) if word_spacing is not None else None,
            "baseline_drift_px": round(baseline_drift_px, 3) if baseline_drift_px is not None else None,
            "baseline_drift_px_cv": round(float(np.std(y_centers) / height), 6) if len(y_centers) else None,
            "letter_height_mean_px": round(mean_height, 3),
            "letter_height_stddev_px": round(height_std, 3),
            "letter_height_cv": round(height_cv, 6) if height_cv is not None else None,
            "contour_count": len(boxes),
            "mean_contour_solidity": round(mean_solidity, 6) if mean_solidity is not None else None,
            "estimated_slant_degrees": round(estimated_slant, 3),
            "line_slope_px_per_px": round(line_slope, 6),
        },
        "measurementAvailability": {
            "letter_size": len(boxes) > 0,
            "letter_size_consistency": len(boxes) >= 2,
            "character_spacing": len(gaps) >= 2,
            "word_spacing": word_spacing is not None,
            "line_alignment": baseline_drift_px is not None,
            "stroke_thickness": stroke_thickness is not None,
            "letter_contours": len(boxes) > 0,
            "mirror_indicator": reversal_detected is not None,
        },
        "reversalDetected": reversal_detected,
        "smoothnessPct": None,
        "feedbackText": feedback,
        "model": {"available": False, "prediction": None, "confidence": None, "version": None},
    }


@app.get("/health")
def health():
    return {"ok": True, "opencvReady": True, "opencvVersion": cv2.__version__, "modelAvailable": False}


@app.post("/analyze")
async def analyze_upload(request: Request):
    payload = await request.json()
    data_url = str(payload.get("imageBase64", ""))
    b64_part = data_url.split(",", 1)[1] if "," in data_url else data_url
    try:
        raw = base64.b64decode(b64_part, validate=True)
    except Exception as exc:
        return JSONResponse(status_code=422, content={"detail": f"Invalid base64 image: {exc}"})
    if len(raw) > 1_500_000:
        return JSONResponse(status_code=413, content={"detail": "Image exceeds 1.5 MB"})
    try:
        image = decode_image(raw)
        return analyze(image, str(payload.get("targetLetter", "b")))
    except Exception as exc:
        return JSONResponse(status_code=422, content={"detail": str(exc)})


def main() -> int:
    try:
        payload = json.loads(sys.stdin.read() or "{}")
    except Exception as exc:
        print(json.dumps({"status": "failed", "opencvReady": False, "reason": f"Invalid input payload: {exc}"}))
        return 0
    data_url = str(payload.get("imageBase64", ""))
    b64_part = data_url.split(",", 1)[1] if "," in data_url else data_url
    try:
        raw = base64.b64decode(b64_part, validate=True)
        print(json.dumps(analyze(decode_image(raw), str(payload.get("targetLetter", "b")))))
    except Exception as exc:
        print(json.dumps({"status": "failed", "opencvReady": False, "reason": str(exc)}))
    return 0


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "serve":
        import uvicorn
        uvicorn.run(app, host="127.0.0.1", port=int(os.getenv("PYTHON_SERVICE_PORT", "8001")))
    else:
        sys.exit(main())
