import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tribody import simulation
from tribody.mcm import Studio
from tribody.store import TriBodyStore


class SimulationTests(unittest.TestCase):
    @patch("tribody.mcm.ask", side_effect=AssertionError("external API"))
    @patch("tribody.mcm.missing", side_effect=AssertionError("key lookup"))
    def test_offline(self, *_):
        with tempfile.TemporaryDirectory() as folder:
            studio = Studio(TriBodyStore(Path(folder)), simulation)
            simulation.seed(studio)
            state = studio.handle("GET", "state", {}, True)
            self.assertTrue(state["simulation"])
            self.assertEqual(state["paper"]["score"], 85)
            self.assertEqual(len(state["paper"]["review_items"]), 3)
            self.assertEqual(state["paper"]["html"].count("[Simulation]"),1)
            self.assertEqual(len(state["artifacts"]),3)
            self.assertIn("72.3", state["paper"]["html"])
            studio.handle("POST", "reset", {}, True)
            simulation.seed(studio)
            self.assertIsNone(studio.handle("GET", "state", {}, True)["selected_problem_id"])

    def test_all_routes(self):
        from tribody.experiments import experiment
        for p in simulation.catalog().values():
            for idx in range(3):
                result = experiment(p, idx)
                brief = simulation.research(p, result["method"])
                result["artifacts"] = simulation.implement(p, idx, {"artifacts":{"hub":brief}}, "coder")
                sections = simulation.paragraphs(result)
                self.assertIn(str(result["chart"]["values"][0]), sections["results"])
