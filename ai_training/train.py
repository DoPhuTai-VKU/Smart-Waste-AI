"""Train YOLOv8s on the original export or a reviewed dataset v2.

Examples from repository root:
  backend/venv/python.exe ai_training/train.py
  backend/venv/python.exe ai_training/train.py --data ai_training/dataset/v2/data.yaml --name smart_waste_yolo_v2
"""

import argparse
from pathlib import Path

from ultralytics import YOLO
import yaml

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    training_dir = Path(__file__).resolve().parent
    parser.add_argument("--data", type=Path, default=training_dir / "data.yaml")
    parser.add_argument("--epochs", type=int, default=100)
    parser.add_argument("--name", default="smart_waste_yolo")
    parser.add_argument("--weights", default="yolov8s.pt")
    parser.add_argument("--check-only", action="store_true", help="Validate dataset without training")
    args = parser.parse_args()
    data_yaml = args.data.resolve()
    if not data_yaml.is_file():
        raise FileNotFoundError(f"Dataset YAML not found: {data_yaml}")
    data = yaml.safe_load(data_yaml.read_text(encoding="utf-8"))
    names = data["names"]
    if isinstance(names, dict):
        names = [names.get(i, names.get(str(i))) for i in range(len(names))]
    if data["nc"] != len(names):
        raise ValueError("Dataset nc does not match class names")
    dataset_dir = Path(data.get("path", data_yaml.parent)).resolve()

    for split_key in ("train", "val", "test"):
        images_dir = (dataset_dir / data[split_key]).resolve()
        labels_dir = images_dir.parent / "labels"
        if not images_dir.is_dir() or not labels_dir.is_dir():
            raise FileNotFoundError(f"Missing YOLO dataset split at {images_dir}")

    counts = [0] * len(names)
    train_images = (dataset_dir / data["train"]).resolve()
    for label_file in (train_images.parent / "labels").glob("*.txt"):
        for line in label_file.read_text(encoding="utf-8").splitlines():
            if line.strip():
                counts[int(line.split()[0])] += 1
    missing = [name for name, count in zip(names, counts) if count == 0]
    if missing:
        raise ValueError(f"Training split has no examples for classes: {missing}")
    if args.epochs < 1:
        raise ValueError("--epochs must be positive")

    print(f"Dataset: {data_yaml}; train boxes: {dict(zip(names, counts))}")
    if args.check_only:
        return

    model = YOLO(args.weights)

    model.train(
        data=str(data_yaml),
        epochs=args.epochs,
        imgsz=640,
        batch=-1,  # Auto-size for the available GPU memory.
        workers=0,  # Avoid Windows checkpoint serialization failures with worker processes.
        name=args.name,
        save=True,
    )

    best_weights = Path(model.trainer.save_dir) / "weights" / "best.pt"
    print(f"Training complete. Best weights: {best_weights}")
    print(f"Backend weights destination: {training_dir.parent / 'backend' / 'weights' / 'best.pt'}")

if __name__ == "__main__":
    main()
