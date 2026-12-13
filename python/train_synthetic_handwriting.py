from __future__ import annotations

import argparse
import json
import platform
import sys
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA_YAML = (
    PROJECT_ROOT
    / "data"
    / "datasets"
    / "synthdata_handwriting"
    / "kaggle"
    / "working"
    / "synthdata"
    / "data.yaml"
)
DEFAULT_OUTPUT_DIR = (
    PROJECT_ROOT / "python" / "experiments" / "synthetic_handwriting"
)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Experimental YOLO handwriting-pattern object detection"
    )
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA_YAML)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--epochs", type=int, default=50)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--model", default="yolo11n.pt")
    parser.add_argument("--device", default="")
    return parser.parse_args()
    

def check_dependencies() -> None:
    missing = []
    for package in ("torch", "torchvision", "ultralytics"):
        try:
            __import__(package)
        except ImportError:
            missing.append(package)

    if missing:
        raise SystemExit(
            "Missing required packages: "
            + ", ".join(missing)
            + "\nInstall with: python -m pip install ultralytics torch torchvision"
        )


def validate_dataset(data_yaml: Path) -> None:
    if not data_yaml.is_file():
        raise SystemExit(f"Dataset YAML not found: {data_yaml}")

    import yaml

    with data_yaml.open("r", encoding="utf-8") as handle:
        config = yaml.safe_load(handle)

    if int(config.get("nc", -1)) != 3:
        raise SystemExit("Expected exactly 3 classes in the dataset YAML")
    if config.get("names") != ["Normal", "Reversal", "Corrected"]:
        raise SystemExit(
            "Dataset class names must be: Normal, Reversal, Corrected"
        )

    train_dir = Path(str(config["train"]))
    val_dir = Path(str(config["val"]))
    if not train_dir.is_dir():
        raise SystemExit(f"Training image directory not found: {train_dir}")
    if not val_dir.is_dir():
        raise SystemExit(f"Validation image directory not found: {val_dir}")


def safe_float(value: object) -> float | None:
    try:
        number = float(value)
        if number != number:
            return None
        return number
    except (TypeError, ValueError):
        return None


def build_per_class_report(metrics: object, class_names: list[str]) -> list[dict]:
    box_metrics = getattr(metrics, "box", metrics)
    ap50 = getattr(box_metrics, "ap50_per_class", None)
    if ap50 is None:
        ap50 = getattr(box_metrics, "ap50", None)
    ap50_95 = getattr(box_metrics, "ap_per_class", None)
    precision = getattr(box_metrics, "p_per_class", None)
    if precision is None:
        precision = getattr(box_metrics, "p", None)
    recall = getattr(box_metrics, "r_per_class", None)
    if recall is None:
        recall = getattr(box_metrics, "r", None)

    rows = []
    for index, name in enumerate(class_names):
        rows.append(
            {
                "class_id": index,
                "class_name": name,
                "precision": (
                    safe_float(precision[index])
                    if precision is not None and index < len(precision)
                    else None
                ),
                "recall": (
                    safe_float(recall[index])
                    if recall is not None and index < len(recall)
                    else None
                ),
                "mAP50": (
                    safe_float(ap50[index])
                    if ap50 is not None and index < len(ap50)
                    else None
                ),
                "mAP50-95": (
                    safe_float(ap50_95[index])
                    if ap50_95 is not None and index < len(ap50_95)
                    else None
                ),
            }
        )
    return rows


def main() -> int:
    args = parse_args()
    check_dependencies()
    validate_dataset(args.data.resolve())

    import torch
    import ultralytics
    from ultralytics import YOLO

    args.output.mkdir(parents=True, exist_ok=True)

    environment = {
        "python": sys.version,
        "platform": platform.platform(),
        "torch": torch.__version__,
        "ultralytics": ultralytics.__version__,
        "device": args.device or "Ultralytics auto",
    }

    model = YOLO(args.model)
    train_results = model.train(
        data=str(args.data.resolve()),
        epochs=args.epochs,
        imgsz=args.imgsz,
        seed=args.seed,
        project=str(args.output),
        name="run",
        exist_ok=False,
        device=args.device if args.device else None,
    )

    best_weights = args.output / "run" / "weights" / "best.pt"
    if not best_weights.is_file():
        save_dir = getattr(getattr(train_results, "trainer", None), "save_dir", None)
        if save_dir:
            best_weights = Path(save_dir) / "weights" / "best.pt"
    if not best_weights.is_file():
        raise SystemExit("Training completed but best.pt was not found")

    best_model = YOLO(str(best_weights))
    metrics = best_model.val(
        data=str(args.data.resolve()),
        split="val",
        imgsz=args.imgsz,
        seed=args.seed,
        project=str(args.output),
        name="metrics",
        exist_ok=True,
        device=args.device if args.device else None,
    )

    box_metrics = getattr(metrics, "box", metrics)
    report = {
        "experiment": "synthetic_handwriting_pattern_object_detection",
        "purpose": "Experimental handwriting-pattern object detection only",
        "not_a_dyslexia_diagnosis": True,
        "environment": environment,
        "dataset": str(args.data.resolve()),
        "classes": ["Normal", "Reversal", "Corrected"],
        "settings": {
            "model": args.model,
            "epochs": args.epochs,
            "imgsz": args.imgsz,
            "seed": args.seed,
        },
        "best_weights": str(best_weights),
        "mAP50": safe_float(getattr(box_metrics, "map50", None)),
        "mAP50-95": safe_float(getattr(box_metrics, "map", None)),
        "precision": safe_float(getattr(box_metrics, "mp", None)),
        "recall": safe_float(getattr(box_metrics, "mr", None)),
        "per_class": build_per_class_report(
            box_metrics, ["Normal", "Reversal", "Corrected"]
        ),
        "ultralytics_results_dict": getattr(metrics, "results_dict", {}),
    }

    report_path = args.output / "evaluation_report.json"
    report_path.write_text(
        json.dumps(report, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print(json.dumps(report, indent=2, ensure_ascii=False))
    print(f"\nEvaluation report: {report_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
