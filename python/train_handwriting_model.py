from __future__ import annotations

import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

import cv2
import numpy as np


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def extract_features(path: Path) -> np.ndarray:
    raw = path.read_bytes()
    image = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_GRAYSCALE)
    if image is None:
        raise ValueError(f"Could not decode {path}")
    gray = cv2.resize(image, (128, 128), interpolation=cv2.INTER_AREA)
    gray = cv2.GaussianBlur(gray, (5, 5), 0)
    _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    ink = thresh > 0
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    heights, widths, areas = [], [], []
    for contour in contours:
        if cv2.contourArea(contour) >= 5:
            x, y, w, h = cv2.boundingRect(contour)
            widths.append(w)
            heights.append(h)
            areas.append(cv2.contourArea(contour))
    ink_density = float(np.mean(ink))
    contrast = float(np.std(gray))
    lap = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    mean_h = float(np.mean(heights)) if heights else 0.0
    mean_w = float(np.mean(widths)) if widths else 0.0
    mean_area = float(np.mean(areas)) if areas else 0.0
    return np.asarray([ink_density, contrast, lap, mean_h, mean_w, mean_area], dtype=np.float64)


def main() -> int:
    parser = argparse.ArgumentParser(description="Train handwriting classifier with leak-safe grouped splits")
    parser.add_argument("--dataset", required=True)
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--participant-column", default="participant_id")
    parser.add_argument("--label-column", default="class_label")
    parser.add_argument("--path-column", default="relative_path")
    parser.add_argument("--output", default="python/model")
    args = parser.parse_args()

    dataset = Path(args.dataset)
    manifest = Path(args.manifest)
    if not dataset.exists() or not manifest.exists():
        raise SystemExit("Dataset or manifest does not exist")

    import csv
    with manifest.open("r", encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    required = {args.participant_column, args.label_column, args.path_column}
    if not rows or not required.issubset(set(rows[0])):
        raise SystemExit(f"Manifest is missing required columns: {sorted(required)}")

    valid_rows = []
    seen_hashes = {}
    hash_conflicts = []
    for row in rows:
        participant = str(row[args.participant_column]).strip()
        label = str(row[args.label_column]).strip()
        if not participant or participant.startswith("TO_BE_COMPLETED"):
            raise SystemExit("Training blocked: participant_id is missing or placeholder")
        path = dataset / str(row[args.path_column]).replace("/", "\\")
        if not path.exists():
            raise SystemExit(f"Training blocked: manifest image not found: {path}")
        digest = sha256(path)
        if digest in seen_hashes:
            previous_label = seen_hashes[digest][0]
            if previous_label != label:
                hash_conflicts.append((str(path), seen_hashes[digest][1], str(row[args.path_column])))
            continue
        seen_hashes[digest] = (label, str(row[args.path_column]))
        valid_rows.append((path, participant, label, digest))
    if hash_conflicts:
        raise SystemExit(f"Training blocked: duplicate images have conflicting labels ({len(hash_conflicts)} conflicts)")

    labels = sorted(set(row[2] for row in valid_rows))
    if len(labels) < 2:
        raise SystemExit("Training blocked: at least two valid class labels are required")
    counts = Counter(row[2] for row in valid_rows)
    if min(counts.values()) < 2:
        raise SystemExit("Training blocked: too few samples in at least one class")

    X = np.vstack([extract_features(row[0]) for row in valid_rows])
    y = np.asarray([row[2] for row in valid_rows])
    groups = np.asarray([row[1] for row in valid_rows])
    unique_groups = np.unique(groups)
    if len(unique_groups) < 3:
        raise SystemExit("Training blocked: grouped split needs at least 3 verified participants")

    try:
        import joblib
        from sklearn.linear_model import LogisticRegression
        from sklearn.metrics import (
            accuracy_score,
            classification_report,
            confusion_matrix,
            f1_score,
            precision_score,
            recall_score,
        )
        from sklearn.model_selection import GroupShuffleSplit
        from sklearn.pipeline import make_pipeline
        from sklearn.preprocessing import StandardScaler
    except ImportError as exc:
        raise SystemExit(f"Training dependencies unavailable: {exc}")

    splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_index, test_index = next(splitter.split(X, y, groups=groups))
    X_train, X_test = X[train_index], X[test_index]
    y_train, y_test = y[train_index], y[test_index]

    pipeline = make_pipeline(StandardScaler(), LogisticRegression(class_weight="balanced", max_iter=2000, random_state=42))
    pipeline.fit(X_train, y_train)
    predictions = pipeline.predict(X_test)

    report = {
        "dataset": str(dataset),
        "manifest": str(manifest),
        "total_manifest_rows": len(rows),
        "unique_nonduplicate_samples": len(valid_rows),
        "labels": labels,
        "class_counts": dict(counts),
        "unique_participants": len(unique_groups),
        "train_participants": sorted(np.unique(groups[train_index]).tolist()),
        "test_participants": sorted(np.unique(groups[test_index]).tolist()),
        "accuracy": float(accuracy_score(y_test, predictions)),
        "precision_macro": float(precision_score(y_test, predictions, average="macro", zero_division=0)),
        "recall_macro": float(recall_score(y_test, predictions, average="macro", zero_division=0)),
        "f1_macro": float(f1_score(y_test, predictions, average="macro", zero_division=0)),
        "confusion_matrix": confusion_matrix(y_test, predictions, labels=labels).tolist(),
        "labels_order": labels,
        "classification_report": classification_report(y_test, predictions, labels=labels, zero_division=0),
        "model_type": "standard-scaled logistic regression on six deterministic OpenCV measurements",
    }

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, output / "handwriting-model.joblib")
    (output / "training-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
