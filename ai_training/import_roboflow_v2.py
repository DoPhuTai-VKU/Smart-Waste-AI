"""Curate the two supplied Roboflow YOLOv8 exports for dataset v2.

Run from the repository root. Source ZIPs are never modified. Each training
image contributes at most one augmented version of the same original photo.
"""

import argparse
import hashlib
import json
import random
import re
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import yaml


SCRIPT_DIR = Path(__file__).resolve().parent
FOOD_ZIP = "Food Waste Detection.v11-all-class-simplified-v11.yolov8.zip"
CONVEYOR_ZIP = "waste conveyor.v1i.yolov8.zip"
FOOD_EXCLUDE = {"Apple", "Pear", "Orange", "Tomato", "Potato", "Other-waste"}
FOOD_TRAIN_LIMIT = 1200
EXPECTED_CONVEYOR = ["cardboard", "glass", "metal", "paper", "plastic"]
EXPECTED_FOOD = [
    "Apple", "Apple-core", "Apple-peel", "Bone", "Bone-fish", "Bread", "Bun",
    "Egg-hard", "Egg-scramble", "Egg-shell", "Egg-steam", "Egg-yolk", "Fish",
    "Meat", "Mussel", "Mussel-shell", "Noodle", "Orange", "Orange-peel",
    "Other-waste", "Pancake", "Pasta", "Pear", "Pear-core", "Pear-peel",
    "Potato", "Rice", "Shrimp", "Shrimp-shell", "Tofu", "Tomato", "Vegetable",
]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def group_variants(archive: zipfile.ZipFile, split: str, names: list[str]):
    groups = defaultdict(list)
    for image_name in archive.namelist():
        if not image_name.startswith(f"{split}/images/") or Path(image_name).suffix.lower() not in {".jpg", ".jpeg", ".png"}:
            continue
        filename = Path(image_name).name
        base = filename.split(".rf.")[0]
        if base == filename:
            raise ValueError(f"Expected Roboflow augmentation name: {image_name}")
        label_name = f"{split}/labels/{Path(filename).stem}.txt"
        if label_name not in archive.NameToInfo:
            raise FileNotFoundError(label_name)
        label_data = archive.read(label_name)
        classes = []
        for row in label_data.decode("utf-8").splitlines():
            if row.strip():
                class_id = int(row.split()[0])
                if not 0 <= class_id < len(names):
                    raise ValueError(f"Invalid class id in {label_name}")
                classes.append(names[class_id])
        groups[base].append((image_name, label_data, classes, split))
    return groups


def choose_variant(variants):
    # Keep the variant with the most labeled objects; crop augmentation may
    # remove objects from other variants of the same original image.
    return min(variants, key=lambda item: (-len(item[2]), item[0]))


def food_scene(image_name: str) -> str:
    """Group adjacent video frames and same-day tray photos into one split."""
    base = Path(image_name).name.split(".rf.")[0]
    if match := re.match(r"image_(\d{14}_\d+)_\d+_jpg$", base):
        return f"video:{match[1]}"
    if match := re.match(r"(\d{14}_\d+)-.*Still\d+_jpg$", base):
        return f"still:{match[1]}"
    if match := re.match(r"(\d{8})T\d{6}_jpg$", base):
        return f"day:{match[1]}"
    if match := re.match(r"(\d{4}-\d\d-\d\d)T", base):
        return f"day:{match[1]}"
    return f"single:{base}"


def write_source(archive: zipfile.ZipFile, output: Path, names: list[str],
                 selected: dict[str, list[tuple]], source_zip: Path, extra: dict):
    if output.exists():
        raise FileExistsError(f"Curated source already exists: {output}")
    report = {"zip": source_zip.name, "sha256": sha256(source_zip),
              "selection": {split: [] for split in selected}, **extra}
    for target_split, variants in selected.items():
        for image_name, label_data, classes, original_split in variants:
            filename = Path(image_name).name
            image_dest = output / target_split / "images" / filename
            label_dest = output / target_split / "labels" / f"{Path(filename).stem}.txt"
            image_dest.parent.mkdir(parents=True, exist_ok=True)
            label_dest.parent.mkdir(parents=True, exist_ok=True)
            image_dest.write_bytes(archive.read(image_name))  # ZIP CRC verified.
            label_dest.write_bytes(label_data)
            report["selection"][target_split].append({"source_split": original_split,
                                                       "image": image_name,
                                                       "classes": sorted(set(classes))})
    (output / "data.yaml").write_text(
        yaml.safe_dump({"nc": len(names), "names": names}, sort_keys=False), encoding="utf-8")
    (output / "source_manifest.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(output, {split: len(items) for split, items in selected.items()}, flush=True)


def import_food(incoming: Path, raw_root: Path):
    source_zip = incoming / FOOD_ZIP
    with zipfile.ZipFile(source_zip) as archive:
        names = yaml.safe_load(archive.read("data.yaml"))["names"]
        if names != EXPECTED_FOOD:
            raise ValueError(f"Food class order differs from expected: {names}")
        grouped = {split: group_variants(archive, split, names)
                   for split in ("train", "valid", "test")}
        all_groups = defaultdict(list)
        for groups in grouped.values():
            for base, variants in groups.items():
                all_groups[base].extend(variants)
        # Reject a whole original if any augmented variant contains an excluded
        # object. Empty-label originals do not help train this target class.
        clean = []
        for variants in all_groups.values():
            if any(set(item[2]) & FOOD_EXCLUDE for item in variants):
                continue
            choice = choose_variant(variants)
            if choice[2]:
                clean.append(choice)
        scenes = defaultdict(list)
        for item in clean:
            scenes[food_scene(item[0])].append(item)
        scene_order = sorted(scenes, key=lambda key: (-len(scenes[key]), key))
        assignment = {key: "train" for key in scene_order[:3]}
        counts = Counter({"train": sum(len(scenes[key]) for key in scene_order[:3]),
                          "val": 0, "test": 0})
        target = {"train": 0.70 * len(clean), "val": 0.15 * len(clean),
                  "test": 0.15 * len(clean)}
        for key in scene_order[3:]:
            split = min(("val", "test", "train"),
                        key=lambda name: counts[name] / target[name])
            assignment[key] = split
            counts[split] += len(scenes[key])
        split_items = {split: [item for item in clean if assignment[food_scene(item[0])] == split]
                       for split in ("train", "val", "test")}
        rng = random.Random(20261212)
        train = sorted(split_items["train"], key=lambda item: item[0])
        if len(train) < FOOD_TRAIN_LIMIT:
            raise ValueError(f"Only {len(train)} eligible Food train originals")
        # Retain examples of rare food types before filling the sample at random.
        prevalence = Counter(name for item in train for name in set(item[2]))
        picked = {}
        for name in sorted(prevalence, key=lambda key: (prevalence[key], key)):
            candidates = [item for item in train if name in item[2]]
            choice = min(candidates, key=lambda item: (len(item[2]), item[0]))
            picked[choice[0]] = choice
        remaining = [item for item in train if item[0] not in picked]
        rng.shuffle(remaining)
        picked.update((item[0], item) for item in remaining[:FOOD_TRAIN_LIMIT - len(picked)])
        selected = {"train": sorted(picked.values(), key=lambda item: item[0]),
                    "val": sorted(split_items["val"], key=lambda item: item[0]),
                    "test": sorted(split_items["test"], key=lambda item: item[0])}
        extra = {"source": "https://universe.roboflow.com/food-1b74y/food-waste-detection-jghxg/dataset/11",
                 "excluded_classes": sorted(FOOD_EXCLUDE),
                 "original_bases": {split: len(groups) for split, groups in grouped.items()},
                 "eligible_originals": len(clean), "scene_groups": assignment,
                 "note": "Scene groups, not Roboflow splits, keep related video frames and same-day photos together."}
        write_source(archive, raw_root / "food_waste_curated", names, selected,
                     source_zip, extra)


def import_conveyor(incoming: Path, raw_root: Path):
    source_zip = incoming / CONVEYOR_ZIP
    with zipfile.ZipFile(source_zip) as archive:
        names = yaml.safe_load(archive.read("data.yaml"))["names"]
        if names != EXPECTED_CONVEYOR:
            raise ValueError(f"Conveyor class order differs from expected: {names}")
        grouped = {split: group_variants(archive, split, names)
                   for split in ("train", "valid", "test")}
        all_groups = defaultdict(list)
        for groups in grouped.values():
            for base, variants in groups.items():
                all_groups[base].extend(variants)
        # The official splits contain neighboring frames of only two videos.
        # Use this source only in train, and evaluate on independent sources.
        selected = {"train": [choose_variant(all_groups[base])
                              for base in sorted(all_groups)]}
        extra = {"source": "https://universe.roboflow.com/purdue-university-ojtm4/waste-conveyor/dataset/1",
                 "original_bases": {split: len(groups) for split, groups in grouped.items()},
                 "note": "All original splits used for train due adjacent video frames across official splits."}
        write_source(archive, raw_root / "purdue_conveyor_curated", names, selected,
                     source_zip, extra)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--incoming", type=Path, default=SCRIPT_DIR / "dataset" / "incoming")
    parser.add_argument("--output", type=Path, default=SCRIPT_DIR / "dataset" / "raw")
    args = parser.parse_args()
    incoming = args.incoming.resolve()
    raw_root = args.output.resolve()
    if not (incoming / FOOD_ZIP).is_file() or not (incoming / CONVEYOR_ZIP).is_file():
        raise FileNotFoundError("Both named Roboflow ZIPs must be in the incoming directory")
    if (raw_root / "food_waste_curated").exists() or (raw_root / "purdue_conveyor_curated").exists():
        raise FileExistsError("A curated source already exists; refusing to overwrite it")
    import_food(incoming, raw_root)
    import_conveyor(incoming, raw_root)


if __name__ == "__main__":
    main()
