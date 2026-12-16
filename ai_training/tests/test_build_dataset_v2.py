"""Checks for label safety when merging different YOLO datasets."""

import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build_dataset_v2 import build, parse_labels  # noqa: E402


class BuildDatasetV2Test(unittest.TestCase):
    def test_unmapped_object_rejects_whole_image(self):
        with tempfile.TemporaryDirectory() as directory:
            label = Path(directory) / "mixed.txt"
            label.write_text("0 0.5 0.5 0.2 0.2\n1 0.3 0.3 0.1 0.1\n", encoding="utf-8")
            lines, excluded = parse_labels(label, ["plastic", "battery"],
                                           {"plastic": "plastic"}, ["plastic"])
            self.assertTrue(excluded)
            self.assertEqual(len(lines), 1)

    def test_test_split_wins_on_identical_image(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source"
            for split in ("train", "test"):
                (source / split / "images").mkdir(parents=True)
                (source / split / "labels").mkdir(parents=True)
                Image.new("RGB", (32, 32), "blue").save(source / split / "images" / "same.png")
                (source / split / "labels" / "same.txt").write_text(
                    "0 0.5 0.5 0.25 0.25\n", encoding="utf-8")
            (source / "data.yaml").write_text("nc: 1\nnames: [plastic]\n", encoding="utf-8")
            config = root / "config.yaml"
            config.write_text("names: [plastic]\nsources:\n  - name: sample\n    root: source\n"
                              "    splits: {train: train, test: test}\n"
                              "    classes: {plastic: plastic}\n", encoding="utf-8")
            report = build(config, root / "output")
            self.assertEqual(report["splits"]["test"]["images"], 1)
            self.assertEqual(report["splits"]["train"]["images"], 0)
            self.assertEqual(report["skipped_duplicates"], 1)

    def test_nearby_video_frames_do_not_cross_splits(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source"
            for split, frames in (("test", [100]), ("train", [120, 200])):
                (source / split / "images").mkdir(parents=True)
                (source / split / "labels").mkdir(parents=True)
                for frame in frames:
                    stem = f"0008_{frame:04d}_5"
                    Image.new("RGB", (32, 32), (frame, 0, 0)).save(
                        source / split / "images" / f"{stem}.png")
                    (source / split / "labels" / f"{stem}.txt").write_text(
                        "0 0.5 0.5 0.25 0.25\n", encoding="utf-8")
            (source / "data.yaml").write_text("nc: 1\nnames: [plastic]\n", encoding="utf-8")
            config = root / "config.yaml"
            config.write_text("names: [plastic]\nsources:\n  - name: sample\n"
                              "    root: source\n    splits: {train: train, test: test}\n"
                              "    temporal_gap_frames: 50\n"
                              "    classes: {plastic: plastic}\n", encoding="utf-8")
            report = build(config, root / "output")
            self.assertEqual(report["splits"]["test"]["images"], 1)
            self.assertEqual(report["splits"]["train"]["images"], 1)
            self.assertEqual(report["skipped_temporal"], 1)


if __name__ == "__main__":
    unittest.main()
