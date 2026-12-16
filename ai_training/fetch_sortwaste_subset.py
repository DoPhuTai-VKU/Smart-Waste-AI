"""Fetch a reproducible subset from the official SortWaste ZIP using HTTP ranges.

The full ZIP is about 12 GB. This script reads its index and chosen members only.
Run from the repository root with the backend Python environment.
"""

import argparse
import io
import json
import random
import re
import struct
import time
import urllib.request
import zipfile
import zlib
from collections import Counter, OrderedDict
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import yaml


URL = "https://sortwaste.di.ubi.pt/datasets/dataset.zip"
SCRIPT_DIR = Path(__file__).resolve().parent
SOURCE_NAMES = ["0 pet", "1 pead", "2 mixed_plastic_soft", "4 ecal", "5 metal",
                "6 cardboard", "7 mixed_plastic_rigid", "8 pet_oleo"]
SOURCE_TO_TARGET = {0: "plastic", 1: "plastic", 2: "plastic", 3: "beverage_carton",
                    4: "metal", 5: "cardboard", 6: "plastic", 7: "plastic"}
ZIP_IMAGES = "dataset/splited_all_dataset"
ZIP_LABELS = "dataset/splited_all_dataset_yolo"
BLOCK_SIZE = 1024 * 1024


class RemoteZipReader(io.RawIOBase):
    def __init__(self, url: str):
        self.url = url
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=30) as response:
            self.size = int(response.headers["Content-Length"])
        self.position = 0
        self.cache = OrderedDict()
        self.requests = 0
        self.bytes_fetched = 0

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.position

    def seek(self, offset, whence=io.SEEK_SET):
        self.position = offset if whence == io.SEEK_SET else (
            self.position + offset if whence == io.SEEK_CUR else self.size + offset)
        if self.position < 0:
            raise ValueError("Negative ZIP position")
        return self.position

    def read(self, size=-1):
        if size < 0:
            size = self.size - self.position
        result = bytearray()
        while size > 0 and self.position < self.size:
            block_id = self.position // BLOCK_SIZE
            if block_id not in self.cache:
                start = block_id * BLOCK_SIZE
                end = min(start + BLOCK_SIZE, self.size) - 1
                request = urllib.request.Request(self.url, headers={"Range": f"bytes={start}-{end}"})
                for attempt in range(4):
                    try:
                        with urllib.request.urlopen(request, timeout=45) as response:
                            if response.status != 206:
                                raise OSError("Dataset server ignored HTTP Range")
                            block = response.read()
                        if len(block) != end - start + 1:
                            raise OSError("Incomplete dataset range")
                        break
                    except (OSError, TimeoutError):
                        if attempt == 3:
                            raise
                        time.sleep(2 ** attempt)
                self.cache[block_id] = block
                self.requests += 1
                self.bytes_fetched += len(block)
                if len(self.cache) > 8:
                    self.cache.popitem(last=False)
            block = self.cache[block_id]
            offset = self.position % BLOCK_SIZE
            chunk = block[offset:offset + size]
            result.extend(chunk)
            self.position += len(chunk)
            size -= len(chunk)
        return bytes(result)


def label_counts(raw: bytes) -> Counter:
    counts = Counter()
    for line in raw.decode("utf-8").splitlines():
        if line.strip():
            class_id = int(line.split()[0])
            if class_id not in SOURCE_TO_TARGET:
                raise ValueError(f"Unknown SortWaste class id: {class_id}")
            counts[SOURCE_TO_TARGET[class_id]] += 1
    return counts


def select_frames(candidates: list[tuple[str, Counter]], count: int, seed: int):
    rng = random.Random(seed)
    candidates = list(candidates)
    rng.shuffle(candidates)
    selected = []
    totals = Counter()
    recent: dict[str, list[int]] = {}
    while candidates and len(selected) < count:
        best_index = None
        best_score = -1.0
        for index, (name, labels) in enumerate(candidates):
            match = re.search(r"/([^/]+?)_(\d+)_\d+\.png$", name)
            if match and any(abs(int(match[2]) - old) < 10 for old in recent.get(match[1], [])):
                continue
            score = (min(labels["cardboard"], max(0, 100 - totals["cardboard"])) * 5
                     + min(labels["metal"], max(0, 100 - totals["metal"])) * 5
                     + min(labels["beverage_carton"], max(0, 200 - totals["beverage_carton"])) * 2
                     + min(labels["plastic"], max(0, 500 - totals["plastic"])) * 0.1)
            if score > best_score:
                best_index, best_score = index, score
        if best_index is None:
            break
        name, labels = candidates.pop(best_index)
        selected.append((name, labels))
        totals.update(labels)
        match = re.search(r"/([^/]+?)_(\d+)_\d+\.png$", name)
        if match:
            recent.setdefault(match[1], []).append(int(match[2]))
    return selected, totals


def fetch_member(info: zipfile.ZipInfo, total_size: int) -> tuple[bytes, int]:
    """Fetch and verify one ZIP member with a single ranged HTTP request."""
    start = info.header_offset
    end = min(start + 30 + len(info.filename.encode("utf-8")) + 1024 + info.compress_size - 1,
              total_size - 1)
    request = urllib.request.Request(URL, headers={"Range": f"bytes={start}-{end}"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                if response.status != 206:
                    raise OSError("Dataset server ignored HTTP Range")
                raw = response.read()
            if len(raw) != end - start + 1:
                raise OSError("Incomplete ZIP member response")
            signature, _, _, _, _, _, _, _, _, name_size, extra_size = struct.unpack(
                "<IHHHHHIIIHH", raw[:30])
            if signature != 0x04034B50:
                raise ValueError(f"Invalid ZIP header for {info.filename}")
            payload_start = 30 + name_size + extra_size
            compressed = raw[payload_start:payload_start + info.compress_size]
            if len(compressed) != info.compress_size:
                raise OSError(f"ZIP member truncated: {info.filename}")
            if info.compress_type == zipfile.ZIP_DEFLATED:
                data = zlib.decompress(compressed, -15)
            elif info.compress_type == zipfile.ZIP_STORED:
                data = compressed
            else:
                raise ValueError(f"Unsupported ZIP compression: {info.compress_type}")
            if len(data) != info.file_size or zlib.crc32(data) != info.CRC:
                raise OSError(f"ZIP member CRC/size mismatch: {info.filename}")
            return data, len(raw)
        except (OSError, TimeoutError):
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)
    raise AssertionError("Unreachable")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--train", type=int, default=250)
    parser.add_argument("--val", type=int, default=50)
    parser.add_argument("--test", type=int, default=50)
    parser.add_argument("--output", type=Path, default=SCRIPT_DIR / "dataset" / "raw" / "sortwaste_subset")
    parser.add_argument("--plan-only", action="store_true")
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()
    output = args.output.resolve()
    reader = RemoteZipReader(URL)
    with zipfile.ZipFile(reader) as archive:
        original_names = yaml.safe_load(archive.read(f"{ZIP_LABELS}/data.yaml"))["names"]
        if original_names != SOURCE_NAMES:
            raise ValueError(f"SortWaste class order changed: {original_names}")
        names = set(archive.namelist())
        selection = {}
        for split, count in (("train", args.train), ("val", args.val), ("test", args.test)):
            prefix = f"{ZIP_LABELS}/{split}/labels/"
            candidates = []
            for label_name in sorted(name for name in names if name.startswith(prefix) and name.endswith(".txt")):
                image_name = f"{ZIP_IMAGES}/{split}/images/{Path(label_name).stem}.png"
                if image_name not in names:
                    raise FileNotFoundError(f"SortWaste image missing for {label_name}")
                candidates.append((image_name, label_counts(archive.read(label_name))))
            selected, totals = select_frames(candidates, count, seed=20261212 + len(split))
            if len(selected) != count:
                raise ValueError(f"Only {len(selected)} suitable frames for {split}; requested {count}")
            selection[split] = selected
            print(split, "images", len(selected), "boxes", dict(totals), flush=True)
        if args.plan_only:
            print(f"Fetched {reader.bytes_fetched / 1e6:.1f} MB in {reader.requests} range requests")
            return
        work = []
        for split, selected in selection.items():
            for image_name, _ in selected:
                stem = Path(image_name).stem
                label_name = f"{ZIP_LABELS}/{split}/labels/{stem}.txt"
                image_dest = output / split / "images" / f"{stem}.png"
                label_dest = output / split / "labels" / f"{stem}.txt"
                image_dest.parent.mkdir(parents=True, exist_ok=True)
                label_dest.parent.mkdir(parents=True, exist_ok=True)
                label_dest.write_bytes(archive.read(label_name))
                if not image_dest.is_file():
                    work.append((archive.getinfo(image_name), image_dest))
        image_bytes_fetched = 0

        def save_one(item):
            info, destination = item
            data, fetched = fetch_member(info, reader.size)
            temporary = destination.with_suffix(".part")
            temporary.write_bytes(data)
            temporary.replace(destination)
            return fetched

        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            futures = [pool.submit(save_one, item) for item in work]
            for index, future in enumerate(as_completed(futures), 1):
                image_bytes_fetched += future.result()
                if index % 10 == 0 or index == len(work):
                    print(f"downloaded {index}/{len(work)} new images; "
                          f"{image_bytes_fetched / 1e6:.1f} MB", flush=True)
        data_yaml = {"nc": len(SOURCE_NAMES), "names": SOURCE_NAMES}
        (output / "data.yaml").write_text(yaml.safe_dump(data_yaml, sort_keys=False), encoding="utf-8")
        report = {"source": URL, "original_zip_bytes": reader.size,
                  "selection": {split: [name for name, _ in selected] for split, selected in selection.items()},
                  "range_requests": reader.requests + len(work),
                  "bytes_fetched": reader.bytes_fetched + image_bytes_fetched}
        (output / "source_manifest.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(f"Done: {output}")


if __name__ == "__main__":
    main()
