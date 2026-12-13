from __future__ import annotations

import csv
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

import cv2
import numpy as np

PROJECT = Path(__file__).resolve().parents[1]
DATASETS = PROJECT / "data" / "datasets"
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff", ".webp"}


def is_image(path: Path) -> bool:
    return path.suffix.lower() in IMAGE_SUFFIXES


def audit_folder(root: Path, label_hint: str) -> dict:
    image_root = root / "images"
    search_root = image_root if image_root.exists() else root
    images = [path for path in search_root.rglob("*") if path.is_file() and is_image(path)]
    categories = Counter()
    dimensions = Counter()
    hashes = defaultdict(list)
    corrupt = []
    total_bytes = 0

    for path in images:
        relative = path.relative_to(search_root).as_posix()
        parts = path.relative_to(search_root).parts
        category = parts[-2] if len(parts) >= 2 else "unclassified"
        categories[category] += 1
        raw = path.read_bytes()
        total_bytes += len(raw)
        digest = hashlib.sha256(raw).hexdigest()
        hashes[digest].append(relative)
        arr = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
        if arr is None:
            corrupt.append(relative)
        else:
            dimensions[f"{arr.shape[1]}x{arr.shape[0]}"] += 1

    duplicates = {
        digest: paths
        for digest, paths in hashes.items()
        if len(paths) > 1
    }
    cross_label_duplicates = 0
    for paths in duplicates.values():
        categories_for_hash = {Path(path).parts[-2] if len(Path(path).parts) >= 2 else "unclassified" for path in paths}
        if len(categories_for_hash) > 1:
            cross_label_duplicates += len(paths)

    csv_files = [path for path in root.rglob("*.csv")]
    csv_summary = []
    participant_mappings = []
    for csv_path in csv_files:
        with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
            reader = csv.DictReader(handle)
            rows = list(reader)
        fields = reader.fieldnames or []
        csv_summary.append({"path": str(csv_path.relative_to(PROJECT)), "rows": len(rows), "fields": fields})
        if "participant_id" in fields:
            valid = [
                row["participant_id"]
                for row in rows
                if row.get("participant_id")
                and not row["participant_id"].startswith("TO_BE_COMPLETED")
            ]
            participant_mappings.append(
                {"path": str(csv_path.relative_to(PROJECT)), "valid_participant_rows": len(valid), "unique_valid_participants": len(set(valid))}
            )

    return {
        "name": root.name,
        "label_hint": label_hint,
        "image_count": len(images),
        "category_counts": dict(sorted(categories.items())),
        "image_bytes": total_bytes,
        "unique_sha256_images": len(hashes),
        "duplicate_entries": sum(len(paths) - 1 for paths in duplicates.values()),
        "duplicate_groups": len(duplicates),
        "cross_label_duplicate_entries": cross_label_duplicates,
        "corrupt_images": corrupt,
        "dimensions": dict(dimensions.most_common(20)),
        "csv_files": csv_summary,
        "participant_mappings": participant_mappings,
        "training_safety": (
            "blocked_no_verified_participant_mapping"
            if not participant_mappings or not any(item["valid_participant_rows"] for item in participant_mappings)
            else "participant_mapping_present_but_requires_verification"
        ),
    }


def main() -> int:
    if not DATASETS.exists():
        raise SystemExit("Dataset folder is missing")
    report = {
        "dysgraphia": audit_folder(DATASETS / "potential-dysgraphia", "Potential vs Low Potential Dysgraphia"),
        "bilingual_dyslexia": audit_folder(DATASETS / "bilingual-dyslexia", "dyslexic/YES vs non-dyslexic/NO"),
    }
    report["model_training_allowed"] = False
    report["reason"] = (
        "No verified per-image participant mapping or leak-free, unambiguous label mapping is available. "
        "The Dysgraphia archive is a separate dysgraphia task. The Dyslexia archive also contains cross-label duplicate images."
    )
    out = PROJECT / "data" / "datasets" / "dataset-audit.json"
    out.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
