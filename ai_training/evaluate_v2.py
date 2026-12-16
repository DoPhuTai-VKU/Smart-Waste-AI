"""Evaluate a trained YOLO detector on a held-out v2 split.

Example:
  backend/venv/python.exe ai_training/evaluate_v2.py \
    --weights runs/detect/smart_waste_yolo_v2_8class/weights/best.pt
"""

import argparse
import json
from pathlib import Path

import yaml
from ultralytics import YOLO


SCRIPT_DIR = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weights", type=Path, required=True)
    parser.add_argument("--data", type=Path, default=SCRIPT_DIR / "dataset" / "v2" / "data.yaml")
    parser.add_argument("--split", choices=("val", "test"), default="test")
    parser.add_argument("--name", default="smart_waste_yolo_v2_test")
    args = parser.parse_args()
    weights = args.weights.resolve()
    data_yaml = args.data.resolve()
    if not weights.is_file() or not data_yaml.is_file():
        raise FileNotFoundError("Weights and dataset data.yaml must both exist")
    names = yaml.safe_load(data_yaml.read_text(encoding="utf-8"))["names"]
    if isinstance(names, dict):
        names = [names.get(index, names.get(str(index))) for index in range(len(names))]
    model = YOLO(str(weights))
    model_names = [model.names[index] for index in range(len(model.names))]
    if model_names != names:
        raise ValueError(f"Model and dataset class order differ: {model_names} != {names}")
    project = SCRIPT_DIR.parent / "runs" / "detect"
    metrics = model.val(data=str(data_yaml), split=args.split, imgsz=640, batch=8,
                        workers=0, project=str(project), name=args.name,
                        exist_ok=True, plots=True)
    per_class = {}
    for position, class_id in enumerate(metrics.box.ap_class_index):
        precision, recall, map50, map5095 = metrics.box.class_result(position)
        per_class[names[int(class_id)]] = {
            "precision": float(precision), "recall": float(recall),
            "map50": float(map50), "map50_95": float(map5095),
        }
    report = {
        "weights": str(weights), "dataset": str(data_yaml), "split": args.split,
        "overall": {"precision": float(metrics.box.mp), "recall": float(metrics.box.mr),
                    "map50": float(metrics.box.map50), "map50_95": float(metrics.box.map)},
        "per_class": per_class,
    }
    destination = project / args.name / "metrics_summary.json"
    destination.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    print(f"Report: {destination}")


if __name__ == "__main__":
    main()
