import unittest

from app.line_counter import Box, LineCounter


def box(x, label="plastic"):
    return Box(label, 0.8, (x - 10, 20, x + 10, 40))


class LineCounterTest(unittest.TestCase):
    def test_crossing_counts_once(self):
        counter = LineCounter()
        ids = []
        for frame, x in enumerate((30, 45, 51, 60, 70, 40), 1):
            ids.append(counter.update([box(x)], 100, frame)[0][0])
        self.assertEqual(len(set(ids)), 1)
        self.assertEqual(counter.counts, {"plastic": 1})
        self.assertEqual(counter.events[0]["direction"], "right")

    def test_direction_and_two_classes(self):
        counter = LineCounter(direction="left")
        counter.update([box(30), box(70, "metal")], 100, 1)
        counter.update([box(65), box(35, "metal")], 100, 2)
        self.assertEqual(counter.counts, {"metal": 1})

    def test_reappearing_object_does_not_create_crossing(self):
        counter = LineCounter(max_missed=1)
        counter.update([box(30)], 100, 1)
        counter.update([], 100, 2)
        counter.update([], 100, 3)
        counter.update([box(70)], 100, 4)
        self.assertEqual(counter.counts, {})


if __name__ == "__main__":
    unittest.main()
