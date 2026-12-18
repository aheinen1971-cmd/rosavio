import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, call
sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_package_retention as policy

NOW = policy.timestamp("2026-12-18T12:00:00Z")
RUN = dict(id=11, head_sha="abc", head_branch="feature/example", event="push",
           path=".github/workflows/rosavio-feature-tests.yml", status="completed",
           conclusion="failure", run_attempt=1, created_at="2026-12-12T08:00:00Z",
           updated_at="2026-12-12T10:00:00Z")
NEW = RUN | dict(id=12, created_at="2026-12-15T12:00:00Z",
                 updated_at="2026-12-15T15:00:00Z", conclusion="success")
ART = dict(id=15, name="rosavio-feature-windows-11", size_in_bytes=512,
           created_at=RUN["updated_at"], expired=False, workflow_run=RUN)


class Safety(unittest.TestCase):
    def exercise(self, item=ART, old=RUN, new=NEW, keep=(), dry=False, current=None):
        api = Mock(side_effect=[item, new, current or old, None])
        report = {}
        policy.clean([item], {11:old,12:new}, keep, NOW, dry, api, report)
        return report, api.call_args_list

    def test_only_artifact(self):
        for result in ("failure", "timed_out", "cancelled"):
            report, calls = self.exercise(old=RUN | dict(conclusion=result))
            self.assertEqual(calls[-1], call("actions/artifacts/15", "DELETE"))
            self.assertEqual(report["freedBytes"], 512)

    def test_preview_and_race(self):
        for args in [dict(dry=True), dict(current=RUN | dict(status="in_progress")),
                     dict(current=RUN | dict(run_attempt=2))]:
            report, calls = self.exercise(**args)
            self.assertEqual(report["freedBytes"], 0)
            self.assertEqual(len(calls), 3)

    def test_untouched(self):
        for name in ("rosavio-pages-rollback","rosavio-feature-windows-12",
                     "video-finder-public-linux-11","github-pages-11-1",
                     "rosavio-feature-linux-flatpak-11-backup"):
            self.assertEqual(self.exercise(item=ART | dict(name=name))[1], [])
        for change in (dict(status="pending"), dict(conclusion="success"), dict(run_attempt=2),
                       dict(path="release"), dict(updated_at=NOW.isoformat())):
            self.assertEqual(self.exercise(old=RUN | change)[1], [])
        for keep in ({"11"},{"15"}):
            self.assertEqual(self.exercise(keep=keep)[1], [])
        for change in (dict(head_branch="feature/other"), dict(conclusion="failure"),
                       dict(path="other"),dict(created_at=RUN["created_at"])):
            self.assertEqual(self.exercise(new=NEW | change)[1], [])
        for change in (dict(expired=True),dict(created_at=NOW.isoformat()),dict(workflow_run=None)):
            self.assertEqual(self.exercise(item=ART | change)[1], [])


if __name__ == "__main__":
    unittest.main()
