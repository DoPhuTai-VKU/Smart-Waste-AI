"""Small dependency-free tracker for a single fixed conveyor camera."""

from dataclasses import dataclass
from math import hypot


@dataclass(frozen=True)
class Box:
    label: str
    confidence: float
    xyxy: tuple[int, int, int, int]

    @property
    def center(self) -> tuple[float, float]:
        x1, y1, x2, y2 = self.xyxy
        return ((x1 + x2) / 2, (y1 + y2) / 2)


@dataclass
class Track:
    id: int
    label: str
    xyxy: tuple[int, int, int, int]
    center: tuple[float, float]
    side: int
    missed: int = 0
    counted: bool = False


class LineCounter:
    """Match nearby same-class boxes and count each ID once across a vertical line."""

    def __init__(self, line_fraction: float = 0.5, direction: str = "both", max_missed: int = 8):
        if not 0.05 <= line_fraction <= 0.95:
            raise ValueError("line_fraction must be between 0.05 and 0.95")
        if direction not in {"left", "right", "both"}:
            raise ValueError("direction must be left, right, or both")
        self.line_fraction = line_fraction
        self.direction = direction
        self.max_missed = max_missed
        self.tracks: dict[int, Track] = {}
        self.counts: dict[str, int] = {}
        self.events: list[dict] = []
        self.next_id = 1

    @staticmethod
    def _side(x: float, line_x: float, margin: float) -> int:
        if x < line_x - margin:
            return -1
        if x > line_x + margin:
            return 1
        return 0

    def update(self, boxes: list[Box], width: int, frame_number: int) -> list[tuple[int, Box]]:
        line_x = width * self.line_fraction
        margin = max(4.0, width * 0.01)
        candidates = []
        for track in self.tracks.values():
            for index, box in enumerate(boxes):
                if track.label != box.label:
                    continue
                distance = hypot(track.center[0] - box.center[0], track.center[1] - box.center[1])
                old_size = max(track.xyxy[2] - track.xyxy[0], track.xyxy[3] - track.xyxy[1])
                new_size = max(box.xyxy[2] - box.xyxy[0], box.xyxy[3] - box.xyxy[1])
                if distance <= max(40, 1.5 * max(old_size, new_size)):
                    candidates.append((distance, track.id, index))

        used_tracks: set[int] = set()
        used_boxes: set[int] = set()
        assignments: dict[int, int] = {}
        for _, track_id, index in sorted(candidates):
            if track_id not in used_tracks and index not in used_boxes:
                assignments[index] = track_id
                used_tracks.add(track_id)
                used_boxes.add(index)

        visible = []
        for index, box in enumerate(boxes):
            side = self._side(box.center[0], line_x, margin)
            if index in assignments:
                track = self.tracks[assignments[index]]
                if side and track.side and side != track.side and not track.counted:
                    crossing = "right" if side > 0 else "left"
                    if self.direction in {"both", crossing}:
                        track.counted = True
                        self.counts[box.label] = self.counts.get(box.label, 0) + 1
                        self.events.append({"frame": frame_number, "track_id": track.id,
                                            "label": box.label, "confidence": round(box.confidence, 3),
                                            "direction": crossing})
                if side:
                    track.side = side
                track.center = box.center
                track.xyxy = box.xyxy
                track.missed = 0
            else:
                track = Track(self.next_id, box.label, box.xyxy, box.center, side)
                self.tracks[track.id] = track
                self.next_id += 1
            visible.append((track.id, box))

        for track_id, track in list(self.tracks.items()):
            if track_id not in used_tracks and track_id not in {item[0] for item in visible}:
                track.missed += 1
                if track.missed > self.max_missed:
                    del self.tracks[track_id]
        return visible
