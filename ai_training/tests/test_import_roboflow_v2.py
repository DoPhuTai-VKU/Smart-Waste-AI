"""Protect scene grouping used to keep Food frames out of other splits."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from import_roboflow_v2 import food_scene  # noqa: E402


class FoodSceneTest(unittest.TestCase):
    def test_frames_of_one_clip_share_a_scene(self):
        first = "image_20220224073000_000043_0000_jpg.rf.abc.jpg"
        next_frame = "image_20220224073000_000043_0003_jpg.rf.def.jpg"
        another_clip = "image_20220224073501_000044_0000_jpg.rf.ghi.jpg"
        self.assertEqual(food_scene(first), food_scene(next_frame))
        self.assertNotEqual(food_scene(first), food_scene(another_clip))

    def test_same_day_tray_photos_share_a_scene(self):
        self.assertEqual(food_scene("20220527T113613_jpg.rf.abc.jpg"),
                         food_scene("20220527T123055_jpg.rf.def.jpg"))


if __name__ == "__main__":
    unittest.main()
