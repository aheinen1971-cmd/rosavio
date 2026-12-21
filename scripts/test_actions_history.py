import datetime as dt
import unittest
import sys
from pathlib import Path
from unittest.mock import patch, call
sys.path.insert(0, str(Path(__file__).resolve().parent))
import actions_history as h

CUTOFF = h.day_start(dt.datetime(2026, 12, 18, tzinfo=dt.timezone.utc))
BASE = dict(path=".github/workflows/rosavio-status.yml", id=11, status="completed",
            run_attempt=1, head_sha="abc", head_branch="main", conclusion="success")


def row(days=50, **fields):
    return dict(BASE, updated_at=(CUTOFF - dt.timedelta(days=days)).isoformat()) | fields


class History(unittest.TestCase):
    def choose(self, run, keep=()):
        return list(h.candidates([run, row(0, id=22, path=run["path"])], keep, CUTOFF))

    def test_daily_bound(self):
        rows = [row(id=i) for i in range(510)] + [row(0, id=550)]
        rows[0]["status"] = "in_progress"
        data = {"actions/runs": rows, "releases": [],
                "actions/artifacts": [{"workflow_run": {"id": 1}}]}
        env = dict(GITHUB_ACTIONS="true", GITHUB_REPOSITORY=h.REPO,
                   GITHUB_REF="refs/heads/main", GITHUB_EVENT_NAME="schedule", DRY_RUN="false")
        with patch.dict(h.os.environ, env), patch.object(h, "day_start", return_value=CUTOFF), \
                patch.object(h, "pages", side_effect=lambda path, *args: data[path]), \
                patch.object(h, "protected", return_value={"2"}), \
                patch.object(h.test_package_retention, "clean"), patch.object(Path, "write_text"), \
                patch.object(h, "process", return_value="deleted") as process, patch.object(h.time, "sleep"):
            h.main()
        self.assertEqual(process.call_args_list, [call(rows[i], False) for i in range(3, 503)])

    def test_retention(self):
        for result, days in h.DAYS.items():
            self.assertFalse(self.choose(row(days-1, conclusion=result)))
            self.assertTrue(self.choose(row(days+1, conclusion=result)))
        self.assertEqual(CUTOFF.day, 18)
        self.assertEqual(h.day_start(dt.datetime(2026, 7, 5, tzinfo=dt.timezone.utc)).hour, 0)

    def test_berlin_midnight(self):
        for month, hour in [(1, 23), (7, 22)]:
            now = dt.datetime(2026, month, 5, hour, tzinfo=dt.timezone.utc)
            self.assertEqual(h.day_start(now), now)
            self.assertEqual(h.day_start(now - dt.timedelta(seconds=1)).day, 5)

    def test_protected(self):
        for key in ["pages", "feature-tests", "flatpak-automatic", "build", "deb",
                    "linux-automatic", "website-links", "future"]:
            self.assertFalse(self.choose(row(path=f".github/workflows/rosavio-{key}.yml")))
        for state in ["queued", "pending", "in_progress", "waiting"]:
            self.assertFalse(self.choose(row(status=state)))
        self.assertFalse(self.choose(row(run_attempt=2)))
        self.assertFalse(self.choose(row(head_branch="feature/example")))
        self.assertFalse(self.choose(row(), {"11"}))
        self.assertFalse(self.choose(row(conclusion="neutral")))
        self.assertFalse(list(h.candidates([row(conclusion="failure")], set(), CUTOFF)))

    @patch.object(h, "api")
    def test_recheck(self, api):
        for changed in [row(status="queued"), row(head_branch="dev"), row(1),
                        row(run_attempt=2), row(head_sha="other")]:
            api.side_effect = [{"total_count":0}, changed]
            self.assertEqual(h.process(row(), False), "kept-changed")
        api.side_effect = [{"total_count":1}]
        self.assertEqual(h.process(row(), False), "kept-artifacts")
        api.side_effect = [{"total_count":0}, row()]
        self.assertEqual(h.process(row(), True), "preview")
        self.assertFalse(any("DELETE" in c.args for c in api.call_args_list))
        api.side_effect = [{"total_count":0}, row(), None]
        self.assertEqual(h.process(row(), False), "deleted")
        self.assertEqual(api.call_args, call("actions/runs/11", "DELETE"))

    @patch.object(h, "api")
    def test_pagination(self, api):
        api.side_effect = [{"workflow_runs":[row()]*100}, {"workflow_runs":[row()]}]
        self.assertEqual(len(list(h.pages("actions/runs","workflow_runs"))),101)


if __name__ == "__main__":
    unittest.main()
