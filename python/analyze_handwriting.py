#!/usr/bin/env python3
"""FastAPI/OpenCV handwriting analysis and backward-compatible CLI."""

import base64
import io
import json
import math
import os
import re
import sys
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

import cv2
import numpy as np
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

CLASS_NAMES = ("Normal", "Reversal", "Corrected")
MODEL_CONFIDENCE_THRESHOLD = 0.25
MODEL_IMAGE_SIZE = 640
TRAINING_GLYPH_SIZE = 32
DIAGNOSTIC_DIR = Path(__file__).resolve().parents[1] / "data" / "handwriting_model_diagnostics"
MODEL_PATH = (
    Path(__file__).resolve().parent
    / "experiments"
    / "synthetic_handwriting"
    / "run"
    / "weights"
    / "best.pt"
)


def load_yolo_model():
    if not MODEL_PATH.is_file():
        return None, f"Model weights not found: {MODEL_PATH}"
    try:
        from ultralytics import YOLO

        return YOLO(str(MODEL_PATH)), None
    except Exception as exc:
        return None, f"Could not load YOLO model: {exc}"


@asynccontextmanager
async def lifespan(application: FastAPI):
    application.state.yolo_model, application.state.model_load_error = load_yolo_model()
    yield


app = FastAPI(title="Dyslexia Detect Handwriting Analysis", lifespan=lifespan)


def predict_handwriting(image, model, model_load_error: Optional[str]) -> dict:
    response = {
        "available": model is not None,
        "prediction": None,
        "confidence": None,
        "version": None,
        "detectionCounts": {name: 0 for name in CLASS_NAMES},
        "detections": [],
        "experimental": True,
        "confidenceThreshold": MODEL_CONFIDENCE_THRESHOLD,
    }
    if model is None:
        response["error"] = model_load_error or "YOLO model is not loaded"
        return response

    try:
        model_yaml = getattr(getattr(model, "model", None), "yaml", {})
        yaml_file = model_yaml.get("yaml_file") if isinstance(model_yaml, dict) else None
        if yaml_file:
            response["version"] = Path(yaml_file).stem
        results = model.predict(
            source=image,
            conf=MODEL_CONFIDENCE_THRESHOLD,
            imgsz=MODEL_IMAGE_SIZE,
            verbose=False,
        )
        if not results:
            return response
        result = results[0]
        names = getattr(result, "names", None) or getattr(model, "names", {})
        boxes = getattr(result, "boxes", None)
        if boxes is None:
            return response

        for detection in boxes:
            class_id = int(detection.cls[0].item())
            if isinstance(names, dict):
                class_name = names.get(class_id, names.get(str(class_id)))
            elif class_id < len(names):
                class_name = names[class_id]
            else:
                class_name = None
            if class_name is None and 0 <= class_id < len(CLASS_NAMES):
                class_name = CLASS_NAMES[class_id]
            if class_name is None:
                class_name = f"class_{class_id}"

            confidence = float(detection.conf[0].item())
            coordinates = detection.xyxy[0].tolist()
            bbox = {
                "x1": round(float(coordinates[0]), 2),
                "y1": round(float(coordinates[1]), 2),
                "x2": round(float(coordinates[2]), 2),
                "y2": round(float(coordinates[3]), 2),
            }
            response["detectionCounts"].setdefault(class_name, 0)
            response["detectionCounts"][class_name] += 1
            response["detections"].append({
                "classId": class_id,
                "className": class_name,
                "confidence": round(confidence, 6),
                "bbox": bbox,
            })

        if response["detections"]:
            best = max(response["detections"], key=lambda item: item["confidence"])
            response["prediction"] = best["className"]
            response["confidence"] = best["confidence"]
        return response
    except Exception as exc:
        response["error"] = f"YOLO inference failed: {exc}"
        return response


def decode_image(raw: bytes):
    arr = np.frombuffer(raw, dtype=np.uint8)
    image = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("Could not decode image")
    return image


def decode_model_image(raw: bytes):
    image = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
    if image is None:
        raise ValueError("Could not decode the separate model stroke image")
    if image.ndim != 3 or image.shape[2] != 4:
        raise ValueError("The separate canvas stroke image must contain an alpha channel")
    return image


def encode_png(image) -> bytes:
    success, encoded = cv2.imencode(".png", image)
    if not success:
        raise ValueError("Could not encode a diagnostic PNG image")
    return encoded.tobytes()


class ModelPreprocessingError(ValueError):
    def __init__(self, message: str, preprocessing: dict):
        super().__init__(message)
        self.preprocessing = preprocessing


def prepare_model_image(
    original_image,
    model_stroke_image,
    target_letter: str,
    diagnostic_id: str,
    original_bytes: Optional[bytes] = None,
    stroke_bytes: Optional[bytes] = None,
):
    height, width = original_image.shape[:2]
    safe_id = diagnostic_id if re.fullmatch(r"[A-Za-z0-9_-]{1,80}", diagnostic_id) else f"analysis-{uuid.uuid4().hex}"
    DIAGNOSTIC_DIR.mkdir(parents=True, exist_ok=True)
    original_ext = ".png"
    if original_bytes and original_bytes.startswith(b"\xff\xd8"):
        original_ext = ".jpg"
    elif original_bytes and len(original_bytes) >= 12 and original_bytes[8:12] == b"WEBP":
        original_ext = ".webp"
    original_path = DIAGNOSTIC_DIR / f"{safe_id}-original{original_ext}"
    original_path.write_bytes(original_bytes or encode_png(original_image))

    stroke_path = None
    if model_stroke_image is not None:
        stroke_path = DIAGNOSTIC_DIR / f"{safe_id}-strokes.png"
        stroke_path.write_bytes(stroke_bytes or encode_png(model_stroke_image))
        if model_stroke_image.shape[:2] != (height, width):
            raise ValueError("Canvas stroke image dimensions do not match the submitted image")
        mask = model_stroke_image[:, :, 3]
        method = "canvas-alpha-strokes-v1"
    else:
        gray = cv2.cvtColor(original_image, cv2.COLOR_BGR2GRAY)
        _, threshold = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        mask = cv2.bitwise_not(threshold) if float(np.mean(gray)) >= 127.0 else threshold
        method = "upload-otsu-foreground-v1"

    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        diagnostics = {
            "originalImage": str(original_path.relative_to(DIAGNOSTIC_DIR.parent.parent)).replace("\\", "/"),
        }
        if stroke_path is not None:
            diagnostics["strokeImage"] = str(stroke_path.relative_to(DIAGNOSTIC_DIR.parent.parent)).replace("\\", "/")
        raise ModelPreprocessingError(
            "No handwriting strokes were found in the model-only image",
            {
                "method": method,
                "sourceWidth": width,
                "sourceHeight": height,
                "modelWidth": MODEL_IMAGE_SIZE,
                "modelHeight": MODEL_IMAGE_SIZE,
                "inkBounds": None,
                "scale": 0.0,
                "diagnostics": diagnostics,
            },
        )
    left, right = int(np.min(xs)), int(np.max(xs))
    top, bottom = int(np.min(ys)), int(np.max(ys))
    ink_width = right - left + 1
    ink_height = bottom - top + 1
    model_image = np.zeros((MODEL_IMAGE_SIZE, MODEL_IMAGE_SIZE), dtype=np.uint8)

    if model_stroke_image is not None:
        glyph_count = max(1, len(target_letter.strip()))
        target_ink_size = min(MODEL_IMAGE_SIZE, TRAINING_GLYPH_SIZE * glyph_count)
        scale = target_ink_size / float(max(ink_width, ink_height))
        target_width = max(1, int(round(ink_width * scale)))
        target_height = max(1, int(round(ink_height * scale)))
        glyph = mask[top:bottom + 1, left:right + 1]
        interpolation = cv2.INTER_AREA if scale < 1.0 else cv2.INTER_LINEAR
        glyph = cv2.resize(glyph, (target_width, target_height), interpolation=interpolation)
        offset_x = (MODEL_IMAGE_SIZE - target_width) // 2
        offset_y = (MODEL_IMAGE_SIZE - target_height) // 2
        model_image[offset_y:offset_y + target_height, offset_x:offset_x + target_width] = glyph
        method += (
            "-32px-glyph-tile"
            if glyph_count == 1
            else f"-{target_ink_size}px-word-layout"
        )
    else:
        scale = MODEL_IMAGE_SIZE / float(max(width, height))
        target_width = max(1, int(round(width * scale)))
        target_height = max(1, int(round(height * scale)))
        resized = cv2.resize(
            mask,
            (target_width, target_height),
            interpolation=cv2.INTER_AREA if scale < 1.0 else cv2.INTER_LINEAR,
        )
        offset_x = (MODEL_IMAGE_SIZE - target_width) // 2
        offset_y = (MODEL_IMAGE_SIZE - target_height) // 2
        model_image[offset_y:offset_y + target_height, offset_x:offset_x + target_width] = resized
        method += "-proportional-letterbox"

    model_path = DIAGNOSTIC_DIR / f"{safe_id}-model-input.png"
    model_path.write_bytes(encode_png(model_image))
    diagnostics = {
        "originalImage": str(original_path.relative_to(DIAGNOSTIC_DIR.parent.parent)).replace("\\", "/"),
        "modelInput": str(model_path.relative_to(DIAGNOSTIC_DIR.parent.parent)).replace("\\", "/"),
    }
    if stroke_path is not None:
        diagnostics["strokeImage"] = str(stroke_path.relative_to(DIAGNOSTIC_DIR.parent.parent)).replace("\\", "/")

    return model_image, {
        "method": method,
        "sourceWidth": width,
        "sourceHeight": height,
        "modelWidth": MODEL_IMAGE_SIZE,
        "modelHeight": MODEL_IMAGE_SIZE,
        "inkBounds": {"x": left, "y": top, "width": ink_width, "height": ink_height},
        "scale": round(scale, 6),
        "diagnostics": diagnostics,
    }


def analyze(
    image,
    target_letter: str,
    model=None,
    model_load_error: Optional[str] = None,
    model_stroke_image=None,
    diagnostic_id: str = "",
    original_bytes: Optional[bytes] = None,
    stroke_bytes: Optional[bytes] = None,
) -> dict:
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    height, width = gray.shape[:2]
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    _, threshold = cv2.threshold(
        blurred, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU
    )

    ink_pixels = int(np.count_nonzero(threshold))
    try:
        model_image, preprocessing = prepare_model_image(
            image,
            model_stroke_image,
            target_letter,
            diagnostic_id,
            original_bytes,
            stroke_bytes,
        )
        model_result = predict_handwriting(
            cv2.cvtColor(model_image, cv2.COLOR_GRAY2BGR),
            model,
            model_load_error,
        )
        model_result["preprocessing"] = preprocessing
    except Exception as exc:
        model_result = {
            "available": model is not None,
            "prediction": None,
            "confidence": None,
            "version": None,
            "detectionCounts": {name: 0 for name in CLASS_NAMES},
            "detections": [],
            "experimental": True,
            "confidenceThreshold": MODEL_CONFIDENCE_THRESHOLD,
            "error": (
                model_load_error
                if model is None and model_load_error
                else f"Model preprocessing failed: {exc}"
            ),
        }
        if isinstance(exc, ModelPreprocessingError):
            model_result["preprocessing"] = exc.preprocessing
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
            "model": model_result,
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
        "model": model_result,
    }


@app.get("/health")
def health():
    model = getattr(app.state, "yolo_model", None)
    model_error = getattr(app.state, "model_load_error", None)
    return {
        "ok": True,
        "opencvReady": True,
        "opencvVersion": cv2.__version__,
        "modelAvailable": model is not None,
        "modelLoadError": model_error,
    }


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
    model_stroke_image = None
    stroke_raw = None
    model_data_url = payload.get("modelImageBase64")
    if model_data_url is not None:
        if not isinstance(model_data_url, str):
            return JSONResponse(status_code=422, content={"detail": "Invalid model stroke image"})
        model_b64 = model_data_url.split(",", 1)[1] if "," in model_data_url else model_data_url
        try:
            stroke_raw = base64.b64decode(model_b64, validate=True)
        except Exception as exc:
            return JSONResponse(status_code=422, content={"detail": f"Invalid model stroke image: {exc}"})
        if len(stroke_raw) > 1_500_000:
            return JSONResponse(status_code=413, content={"detail": "Model stroke image exceeds 1.5 MB"})
    try:
        image = decode_image(raw)
        if stroke_raw is not None:
            model_stroke_image = decode_model_image(stroke_raw)
        return analyze(
            image,
            str(payload.get("targetLetter", "b")),
            getattr(request.app.state, "yolo_model", None),
            getattr(request.app.state, "model_load_error", None),
            model_stroke_image,
            str(payload.get("diagnosticId", "")),
            raw,
            stroke_raw,
        )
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
        model_stroke_image = None
        stroke_raw = None
        model_data_url = payload.get("modelImageBase64")
        if model_data_url is not None:
            model_b64 = str(model_data_url).split(",", 1)[-1]
            stroke_raw = base64.b64decode(model_b64, validate=True)
            model_stroke_image = decode_model_image(stroke_raw)
        model, model_load_error = load_yolo_model()
        print(json.dumps(analyze(
            decode_image(raw),
            str(payload.get("targetLetter", "b")),
            model,
            model_load_error,
            model_stroke_image,
            str(payload.get("diagnosticId", "")),
            raw,
            stroke_raw,
        )))
    except Exception as exc:
        print(json.dumps({"status": "failed", "opencvReady": False, "reason": str(exc)}))
    return 0


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "serve":
        import uvicorn
        uvicorn.run(app, host="127.0.0.1", port=int(os.getenv("PYTHON_SERVICE_PORT", "8001")))
    else:
        sys.exit(main())
