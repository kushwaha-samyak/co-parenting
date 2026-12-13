import importlib.util
from pathlib import Path
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location("api_scopes", Path(__file__).with_name("check-api-scopes.py"))
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class ApiScopeTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        (self.root / "domain").mkdir()
        for name in ["api.yaml", "spec.md", "migration.sql", "tests.go", "evidence.md"]:
            (self.root / name).write_text("fixture")
        self.scope = dict(id="fixture", version=1, owner="domain", status="development",
                          canonicalContract="api.yaml", specification="spec.md",
                          operationIds=["readFixture"], authentication="verified-session",
                          accessScopes=["own-account"], dataClassifications=["private"],
                          capabilitiesGranted=[], migration="migration.sql", tests=["tests.go"],
                          evidence="evidence.md")
        self.operations = {"readFixture": {"x-hosted-only": True, "security": [{"OAuth": []}]}}

    def test_valid_scope_is_bound_to_real_contract_and_existing_evidence(self):
        self.assertEqual([], MODULE.validate_scope(self.root, self.scope, self.operations, set()))

    def test_unknown_operations_and_anonymous_contracts_are_rejected(self):
        self.assertTrue(MODULE.validate_scope(self.root, self.scope, {}, set()))
        self.operations["readFixture"]["security"] = [{}]
        self.assertTrue(MODULE.validate_scope(self.root, self.scope, self.operations, set()))

    def test_duplicate_ownership_and_missing_or_escaping_sources_are_rejected(self):
        self.assertTrue(MODULE.validate_scope(self.root, self.scope, self.operations, {"readFixture"}))
        self.scope["tests"] = ["not-present.go"]
        self.assertTrue(MODULE.validate_scope(self.root, self.scope, self.operations, set()))
        self.scope["tests"] = [str(Path(__file__).resolve())]
        self.assertTrue(MODULE.validate_scope(self.root, self.scope, self.operations, set()))


if __name__ == "__main__":
    unittest.main()
