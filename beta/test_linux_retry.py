import unittest,urllib.error
from unittest.mock import patch
import linux_gate as gate

class Retry(unittest.TestCase):
    def test_temporary(self):
        for status in (503,502,504,500,429):
            exc=urllib.error.HTTPError("https://example.invalid",status,"test",{},None)
            with patch.object(gate,"read_once",side_effect=[exc,b"ok"]),patch.object(gate.time,"sleep") as pause:
                self.assertEqual(gate.read("url"),b"ok")
                pause.assert_called_once_with(3)
    def test_fail_closed(self):
        for code,count in ((404,1),(403,1),(503,4)):
            with patch.object(gate,"read_once",side_effect=urllib.error.HTTPError("https://example.invalid",code,"test",{},None)) as read,patch.object(gate.time,"sleep"):
                with self.assertRaises(urllib.error.HTTPError):gate.read("url")
                self.assertEqual(read.call_count,count)
