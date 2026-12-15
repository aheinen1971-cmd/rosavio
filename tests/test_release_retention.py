import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('retention', Path(__file__).resolve().parents[1] / 'scripts/release-retention.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)


def release(number, ver='161.0.1', platform='windows', **extra):
    tag = f'v{ver}-rosavio' + ('-linux-x64' if platform == 'linux' else '') + f'.{number}'
    return {'id': number, 'tag_name': tag, 'draft': False, 'prerelease': False,
            'assets': [{'id': number * 10, 'name': 'public-update-test.json', 'size': 100, 'browser_download_url': 'https://example.com/report'}], **extra}


class Retention(unittest.TestCase):
    def test_defer_then_resume(self):
        flat = {'newNativeRelease':release(2,'162.0','linux')['tag_name'],'passed':True}
        with patch.object(m,'idle',side_effect=[m.ProductActive('busy'),None,None]), patch.object(m,'api',return_value=release(1,'162.0')), patch.object(m,'public',side_effect=lambda url:json.dumps(flat)):
            self.assertFalse(m.ready())
            self.assertTrue(m.ready())
            flat['newNativeRelease']=release(3,'162.0.1','linux')['tag_name']
            self.assertFalse(m.ready())

    def test_gate_api_failure(self):
        with patch.object(m,'idle',side_effect=OSError()):
            with self.assertRaises(OSError): m.ready()

    def test_numeric_version_order(self):
        self.assertGreater(m.version('161.0.10'), m.version('161.0.2'))
        self.assertEqual(m.version('161.0'), m.version('161.0.0'))

    def test_current_previous_and_newer_are_kept(self):
        rows = [release(1, '159.0'), release(2, '160.0'), release(3, '161.0'), release(4, '161.0.1'), release(5, '162.0')]
        self.assertEqual([r['id'] for r in m.choose(rows, '161.0.1', '161.0', set())], [1, 2])

    def test_all_builds_of_kept_versions_remain(self):
        rows = [release(1, '161.0'), release(2, '161.0', 'linux'), release(3, '161.0.1')]
        self.assertEqual(m.choose(rows, '161.0.1', '161.0', set()), [])

    def test_channels_drafts_prereleases_unknown_tags_untouched(self):
        rows = [release(1, '159.0', draft=True), release(2, '159.0', prerelease=True)]
        rows += [release(i, tag_name=tag) for i, tag in enumerate(['rosavio-flatpak-repository', 'rosavio-linux-x64-latest', 'rosavio-weitersehen-updates', 'video-finder-updates', 'v159.0-other.1'], 3)]
        self.assertEqual(m.choose(rows, '161.0.1', '161.0', set()), [])

    def test_literal_dependency_kept(self):
        old = release(1, '159.0')
        self.assertEqual(m.choose([old], '161.0.1', '161.0', {old['tag_name']}), [])

    def test_active_build_blocks(self):
        with patch.object(m, 'pages', return_value=[{'id': 42, 'path': '.github/workflows/rosavio-build.yml'}]):
            with self.assertRaises(RuntimeError): m.idle()

    def test_pagination_all_pages(self):
        with patch.object(m, 'api', side_effect=[list(range(100)), [100]]) as api:
            self.assertEqual(len(m.pages('releases')), 101)
            self.assertIn('page=2', api.call_args.args[0])

    def test_api_error_does_not_produce_plan(self):
        with patch.object(m, 'idle', side_effect=OSError('API unavailable')):
            with self.assertRaises(OSError): m.plan()

    def test_incomplete_predecessor_blocks_deletion(self):
        with patch.object(m, 'idle'), patch.object(m, 'delivery', return_value={'version': '161.0.1'}), patch.object(m, 'pages', return_value=[release(1, '161.0')]):
            with self.assertRaises(AssertionError): m.plan()

    def test_failed_predecessor_proof_blocks_deletion(self):
        rows = [release(1, '161.0'), release(2, '161.0', 'linux')]
        with patch.object(m, 'idle'), patch.object(m, 'delivery', return_value={'version': '161.0.1'}), patch.object(m, 'pages', return_value=rows), patch.object(m, 'update_report', side_effect=AssertionError('failed')):
            with self.assertRaises(AssertionError): m.plan()

    def test_signature_bypass_rejected(self):
        report = {'passed': True, 'after': {'version': '161.0.1', 'buildID': '20261206011532'}, 'signatureVerificationDisabled': True}
        with patch.object(m, 'public', return_value=json.dumps(report).encode()):
            with self.assertRaises(AssertionError): m.update_report(release(1))

    def test_missing_public_proof_rejected(self):
        with self.assertRaises(RuntimeError): m.update_report(release(1, assets=[]))

    def test_delivery_requires_exact_flatpak_build_and_all_checks(self):
        win, linux = release(4), release(5, platform='linux')
        report = {'after': {'buildID': '20261206011532'}}
        linux_feed = ('<updates><update buildID="20261206011532"><patch URL="https://github.com/' + m.REPO + '/releases/download/' + linux['tag_name'] + '/rosavio.complete.mar"/></update></updates>').encode()
        win_feed = b'<updates><update buildID="20261206011532"/></updates>'
        flags = ('passed', 'publicInstallationPassed', 'publicUpdateTestPassed', 'gpgVerificationRequired', 'profilePreservationPassed', 'extensionFunctionAndSettingsPreserved', 'containerPageLoadedAfterUpdate', 'browserPagesAfterUpdatePassed', 'workspaceAfterUpdatePassed')
        flat = {key: True for key in flags}
        flat.update(desktopIconAndExtensionTestsPending=False, languages=20, newNativeRelease=linux['tag_name'], newBuildID='20261206011532', newCommit='commit')
        for change in ({'newBuildID': '20261201000000'}, {'gpgVerificationRequired': False}, {'languages': 19}, {'desktopIconAndExtensionTestsPending': True}, {'newNativeRelease': 'old'}, {'passed': False}):
            with self.subTest(change=change), patch.object(m, 'api', side_effect=[win, linux]), patch.object(m, 'update_report', return_value=report), patch.object(m, 'public', side_effect=[linux_feed, win_feed, json.dumps({**flat, **change}).encode()]):
                with self.assertRaises(AssertionError): m.delivery()
        with patch.object(m, 'api', side_effect=[win, linux]), patch.object(m, 'update_report', return_value=report), patch.object(m, 'public', side_effect=[linux_feed, win_feed, json.dumps(flat).encode()]):
            self.assertEqual(m.delivery()['version'], '161.0.1')

    def test_changed_release_inventory_never_deletes(self):
        saved = {'delivery': {'version': '161.0.1'}, 'previousVersion': '161.0', 'targets': [release(1, '159.0')]}
        fresh = {**saved, 'targets': [release(2, '159.0')]}
        with patch.object(m, 'plan', return_value=fresh), patch.object(m, 'api') as api:
            with self.assertRaises(AssertionError): m.apply(saved, 'unused.json')
            api.assert_not_called()

    def test_changed_delivery_never_deletes(self):
        saved = {'delivery': {'version': '161.0.1'}, 'previousVersion': '161.0', 'targets': []}
        with patch.object(m, 'plan', return_value={**saved, 'delivery': {'version': '162.0'}}), patch.object(m, 'api') as api:
            with self.assertRaises(AssertionError): m.apply(saved, 'unused.json')
            api.assert_not_called()

    def test_only_exact_release_endpoint_deleted_and_result_saved(self):
        old = release(1, '159.0')
        saved = {'delivery': {'version': '161.0.1'}, 'previousVersion': '161.0', 'targets': [old]}
        with tempfile.TemporaryDirectory() as folder, patch.object(m, 'plan', return_value=saved), patch.object(m, 'idle'), patch.object(m, 'delivery', return_value=saved['delivery']), patch.object(m, 'pages', return_value=[]), patch.object(m, 'api', side_effect=[old, 204]) as api:
            path = Path(folder) / 'result.json'
            m.apply(saved, path)
            self.assertEqual(api.call_args.args, ('releases/1',))
            self.assertEqual(api.call_args.kwargs, {'method': 'DELETE'})
            self.assertTrue(json.loads(path.read_text())['passed'])
            self.assertFalse(json.loads(path.read_text())['tagsDeleted'])
            self.assertTrue(path.with_name('deleting-release.json').exists())


if __name__ == '__main__': unittest.main()
