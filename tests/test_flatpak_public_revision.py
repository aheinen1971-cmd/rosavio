import pathlib,subprocess,sys,unittest
from unittest.mock import Mock
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'scripts'))
from flatpak_public_revision import require_public_revision, public_transfer


class PublicRevisionTests(unittest.TestCase):
    def check(self, values, update=None, phase='seed', attempts=3):
        installed=Mock(side_effect=values); update=update or Mock()
        sleep=Mock(); log=Mock()
        require_public_revision('expected',installed,update,phase=phase,
                                attempts=attempts,interval=10,sleep=sleep,log=log)
        return installed,update,sleep,log

    def test_matching_baseline_does_not_update(self):
        _,update,sleep,_=self.check(['expected'])
        update.assert_not_called();sleep.assert_not_called()

    def test_delayed_baseline_requires_exact_revision(self):
        installed,update,sleep,log=self.check(['previous','previous','expected'])
        self.assertEqual(installed.call_count,3)
        self.assertEqual(update.call_count,2);self.assertEqual(sleep.call_count,2)
        self.assertIn('installed=previous',log.call_args_list[0].args[0])

    def test_delayed_candidate(self):
        _,update,_,_=self.check(['baseline','expected'],phase='verify')
        update.assert_called_once()

    def test_wrong_revision_never_passes(self):
        with self.assertRaisesRegex(SystemExit,'expected=expected, installed=wrong'):
            self.check(['wrong']*3)

    def test_signature_or_transport_failure_is_not_swallowed(self):
        update=Mock(side_effect=subprocess.CalledProcessError(1,['flatpak','update']))
        with self.assertRaises(subprocess.CalledProcessError):
            self.check(['previous'],update)
        update.assert_called_once()

    def test_default_wait_covers_public_cache_lifetime(self):
        installed=Mock(side_effect=['cached']*61+['expected'])
        update=Mock();sleep=Mock()
        require_public_revision('expected',installed,update,phase='verify',sleep=sleep,log=Mock())
        self.assertEqual(installed.call_count,62)
        self.assertEqual(update.call_count,61)
        self.assertEqual(sum(c.args[0] for c in sleep.call_args_list),610)

    def test_default_wait_remains_bounded(self):
        update=Mock();sleep=Mock();installed=Mock(return_value='wrong')
        with self.assertRaisesRegex(SystemExit,'installed=wrong'):
            require_public_revision('expected',installed,update,phase='verify',sleep=sleep,log=Mock())
        self.assertEqual(installed.call_count,73)
        self.assertEqual(update.call_count,72)
        self.assertEqual(sum(c.args[0] for c in sleep.call_args_list),720)

    def test_no_checks_rejected(self):
        with self.assertRaises(ValueError):self.check([],attempts=0)



class PublicTransferTests(unittest.TestCase):
    def failure(self,code,extra=""):
        return subprocess.CalledProcessError(1,["flatpak"],stderr=extra+"Error: Failed to install: Server returned HTTP "+str(code))

    def test_observed_errors_then_success(self):
        op=Mock(side_effect=[self.failure(i) for i in [404,503,503]]+["ok"])
        pauses=[]
        self.assertEqual(public_transfer(op,sleep=pauses.append,log=Mock()),"ok")
        self.assertEqual(pauses,[15,30,45])

    def test_bounded_failure(self):
        pauses=[]
        with self.assertRaises(subprocess.CalledProcessError):
            public_transfer(Mock(side_effect=self.failure(503)),sleep=pauses.append,log=Mock())
        self.assertEqual(sum(pauses),720)

    def test_hard_errors_are_fatal(self):
        for error in [self.failure(403), self.failure(401),self.failure(503,"GPG signature failed\n"),
                      self.failure(404,"TLS certificate failed\n"),subprocess.CalledProcessError(1,["flatpak"])]:
            op=Mock(side_effect=error)
            with self.assertRaises(subprocess.CalledProcessError):
                public_transfer(op,sleep=Mock(),log=Mock())
            op.assert_called_once()

    def test_descriptor(self):
        from urllib.error import HTTPError
        op=Mock(side_effect=[HTTPError("url",502,"bad gateway",{},None),"data"])
        self.assertEqual(public_transfer(op,sleep=Mock(),log=Mock()),"data")

if __name__=='__main__':unittest.main()
