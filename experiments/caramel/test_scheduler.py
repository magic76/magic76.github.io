import unittest
import numpy as np
from run_onnx import generate, CARD


class SchedulerTest(unittest.TestCase):
    def test_prompt_and_feedback(self):
        prompt = np.arange(32, dtype=np.int64).reshape(2, 8, 2)
        history = {}
        def step(s, inp, t, forced):
            if t == 0:
                np.testing.assert_array_equal(inp, np.full((1, 16), CARD))
            else:
                np.testing.assert_array_equal(inp[0], np.concatenate(
                    (history[s, t-1][0], history[1-s, t-1][0])))
            result = np.where(forced >= 0, forced, 100 + s*100 + t*8 + np.arange(8))
            history[s,t] = result.copy()
            return result
        codes, times = generate(step, 2, prompt)
        np.testing.assert_array_equal(codes[:, :, :2], prompt)
        self.assertEqual(codes.shape, (2, 8, 4))
        self.assertEqual(len(times), 5)
        self.assertEqual(codes[0, 0, 3], 124)
        self.assertEqual(codes[0, 1, 3], 133)

    def test_reject_invalid_output(self):
        with self.assertRaises(ValueError):
            generate(lambda *args: np.zeros((1, 8), dtype=np.int64), 1,
                     np.zeros((2, 8, 0), dtype=np.int64))


if __name__ == "__main__":
    unittest.main()
