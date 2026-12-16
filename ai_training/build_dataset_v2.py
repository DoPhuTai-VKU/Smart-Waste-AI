"""Build a reviewed YOLO dataset while preserving source splits and originals.

Run from repository root: backend/venv/python.exe ai_training/build_dataset_v2.py
External sources can be added to dataset_v2_config.yaml after label review.
"""

import argparse
import hashlib
import json
import re
import shutil
from pathlib import Path

import yaml
from PIL import Image, UnidentifiedImageError


SCRIPT_DIR = Path(__file__).resolve().parent
SPLITS = ("test", "val", "train")  # Hold-outs win on identical image content.
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def read_names(data_yaml: Path) -> list[str]:
    data = yaml.safe_load(data_yaml.read_text(encoding="utf-8"))
    names = data["names"]
    if isinstance(names, dict):
        names = [names.get(index, names.get(str(index))) for index in range(len(names))]
    if not isinstance(names, list) or not names or any(not isinstance(name, str) for name in names):
        raise ValueError(f"Invalid class names in {data_yaml}")
    if data.get("nc", len(names)) != len(names):
        raise ValueError(f"nc does not match names in {data_yaml}")
    return names


def parse_labels(path: Path, source_names: list[str], mapping: dict[str, str],
                 target_names: list[str]) -> tuple[list[str], bool]:
    """Return mapped YOLO lines; reject an entire image with an unmapped object."""
    lines = []
    excluded = False
    for line_number, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        parts = raw.split()
        if not parts:
            continue
        if len(parts) != 5:
            raise ValueError(f"Expected five YOLO fields at {path}:{line_number}")
        try:
            source_id = int(parts[0])
            coords = [float(value) for value in parts[1:]]
        except ValueError as exc:
            raise ValueError(f"Invalid YOLO values at {path}:{line_number}") from exc
        if not 0 <= source_id < len(source_names):
            raise ValueError(f"Class id outside names at {path}:{line_number}")
        x, y, w, h = coords
        if (not 0 <= x <= 1 or not 0 <= y <= 1 or not 0 < w <= 1 or not 0 < h <= 1
                or x - w / 2 < -0.001 or y - h / 2 < -0.001
                or x + w / 2 > 1.001 or y + h / 2 > 1.001):
            raise ValueError(f"Box outside image at {path}:{line_number}")
        target = mapping.get(source_names[source_id])
        if target is None:
            excluded = True
            continue
        if target not in target_names:
            raise ValueError(f"Unknown target class {target} in mapping for {path}")
        lines.append(" ".join([str(target_names.index(target)), *parts[1:]]))
    return lines, excluded


def file_hash(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def temporal_key(path: Path) -> tuple[str, int]:
    """SortWaste filenames encode a video ID and frame number."""
    match = re.fullmatch(r"(\d+)_(\d+)_\d+", path.stem)
    if match is None:
        raise ValueError(f"Cannot read video/frame from {path.name}")
    return match.group(1), int(match.group(2))


def build(config_path: Path, output: Path) -> dict:
    config = yaml.safe_load(config_path.read_text(encoding="utf-8"))
    names = config["names"]
    if len(names) != len(set(names)) or any(not isinstance(name, str) for name in names):
        raise ValueError("Target class names must be unique strings")
    if output.exists():
        raise FileExistsError(f"Output already exists; source data preserved: {output}")

    config_root = config_path.parent
    sources = []
    for source in config["sources"]:
        root = (config_root / source["root"]).resolve()
        if not root.is_dir():
            raise FileNotFoundError(f"Source dataset missing: {root}")
        source_names = read_names(root / "data.yaml")
        mapping = source["classes"]
        if set(mapping) - set(source_names):
            raise ValueError(f"Mapping contains nonexistent classes in {source['name']}")
        sources.append((source, root, source_names))

    seen_hashes: dict[str, tuple[str, list[str], str]] = {}
    summary = {"classes": names, "sources": {}, "splits": {}, "skipped_unmapped": 0,
               "skipped_duplicates": 0, "skipped_empty": 0, "skipped_explicit": 0,
               "skipped_temporal": 0}
    accepted_frames: dict[str, dict[str, list[tuple[str, int]]]] = {}
    # Build test first across all sources so duplicates cannot leak into training.
    for split in SPLITS:
        summary["splits"][split] = {"images": 0, "boxes": dict.fromkeys(names, 0)}
        for source, root, source_names in sources:
            source_report = summary["sources"].setdefault(
                source["name"], {"root": str(root), "provenance": source.get("provenance", ""),
                                 "images": 0, "boxes": dict.fromkeys(names, 0)})
            source_split = source["splits"].get(split)
            if source_split is None:
                continue
            images_dir = root / source_split / "images"
            labels_dir = root / source_split / "labels"
            if not images_dir.is_dir() or not labels_dir.is_dir():
                raise FileNotFoundError(f"Missing images/labels at {root / source_split}")
            for image_path in sorted(images_dir.iterdir()):
                if image_path.suffix.lower() not in IMAGE_EXTENSIONS:
                    continue
                if image_path.name in source.get("exclude_images", []):
                    summary["skipped_explicit"] += 1
                    continue
                label_path = labels_dir / f"{image_path.stem}.txt"
                if not label_path.is_file():
                    raise FileNotFoundError(f"Image has no YOLO label file: {image_path}")
                lines, excluded = parse_labels(label_path, source_names, source["classes"], names)
                if excluded:
                    summary["skipped_unmapped"] += 1
                    continue
                if not lines and not source.get("allow_empty", False):
                    summary["skipped_empty"] += 1
                    continue
                gap = source.get("temporal_gap_frames", 0)
                frame_key = temporal_key(image_path) if gap else None
                source_frames = accepted_frames.setdefault(source["name"], {})
                if frame_key is not None and any(
                    other_split != split and abs(other_frame - frame_key[1]) <= gap
                    for other_split, other_frame in source_frames.get(frame_key[0], [])
                ):
                    summary["skipped_temporal"] += 1
                    continue
                try:
                    with Image.open(image_path) as image:
                        image.verify()
                except (UnidentifiedImageError, OSError) as exc:
                    raise ValueError(f"Unreadable image: {image_path}") from exc
                digest = file_hash(image_path)
                if digest in seen_hashes:
                    old_split, old_lines, old_path = seen_hashes[digest]
                    if lines != old_lines:
                        raise ValueError(f"Conflicting labels for identical image: {old_path} and {image_path}")
                    summary["skipped_duplicates"] += 1
                    continue
                seen_hashes[digest] = (split, lines, str(image_path))
                if frame_key is not None:
                    source_frames.setdefault(frame_key[0], []).append((split, frame_key[1]))
                stem = f"{source['name']}_{digest[:16]}"
                image_dest = output / split / "images" / f"{stem}{image_path.suffix.lower()}"
                label_dest = output / split / "labels" / f"{stem}.txt"
                image_dest.parent.mkdir(parents=True, exist_ok=True)
                label_dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(image_path, image_dest)
                label_dest.write_text("\n".join(lines) + "\n", encoding="utf-8")
                summary["splits"][split]["images"] += 1
                source_report["images"] += 1
                for line in lines:
                    class_name = names[int(line.split()[0])]
                    summary["splits"][split]["boxes"][class_name] += 1
                    source_report["boxes"][class_name] += 1

    data_yaml = {"path": str(output.resolve()), "train": "train/images", "val": "val/images",
                 "test": "test/images", "nc": len(names), "names": names}
    (output / "data.yaml").write_text(yaml.safe_dump(data_yaml, sort_keys=False, allow_unicode=True),
                                      encoding="utf-8")
    (output / "manifest.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False),
                                           encoding="utf-8")
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=SCRIPT_DIR / "dataset_v2_config.yaml")
    parser.add_argument("--output", type=Path, default=SCRIPT_DIR / "dataset" / "v2")
    args = parser.parse_args()
    result = build(args.config.resolve(), args.output.resolve())
    print(json.dumps(result["splits"], ensure_ascii=False, indent=2))
    print(f"Dataset built: {args.output.resolve()}")


if __name__ == "__main__":
    main()
