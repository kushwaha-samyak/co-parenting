import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

spec = importlib.util.spec_from_file_location("atlas_render", Path(__file__).with_name("render.py"))
atlas = importlib.util.module_from_spec(spec)
spec.loader.exec_module(atlas)

class AtlasRenderTest(unittest.TestCase):
    def test_all_dated_cards_are_rendered_with_portable_artifact_paths(self):
        page = {"n":0,"title":"Local test","intro":"Synthetic","scope":"Current", "steps":[f"Step {i}\nReview the result" for i in range(4)],"cards":[[f"DATED CARD {i}","Synthetic value","green"] for i in range(8)],"proof":"Checks recorded"}
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / "rendered"
            output.mkdir()
            with patch.object(atlas, "OUT", output), patch.object(atlas.subprocess, "run"):
                result = atlas.render(page)
            svg = (output / "00.svg").read_text()
            ET.fromstring(svg)
            for i in range(8):
                self.assertIn(f"DATED CARD {i}", svg)
            self.assertEqual(result["svg"], "rendered/00.svg")
            self.assertEqual(result["png"], "rendered/00.png")

if __name__ == "__main__":
    unittest.main()
