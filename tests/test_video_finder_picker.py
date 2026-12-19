import io
import json
from pathlib import Path
import struct
import sys
import unittest
from unittest.mock import patch
from tempfile import TemporaryDirectory
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'native/video_finder'))
import host


class Picker(unittest.TestCase):
    def test_choice(self):
        with TemporaryDirectory() as root:
            initial = Path(root)
            chosen = initial/'chosen'
            chosen.mkdir()
            for value, extra in [(chosen, {}), (None, {}), (chosen, {'path': str(chosen)}), (initial/'missing', {})]:
                operation = host.Operation(output=initial)
                out = io.BytesIO()
                payload = json.dumps(dict(action='chooseFolder', **extra)).encode()
                with patch.object(host, 'choose_folder', return_value=value) as pick:
                    host.serve(io.BytesIO(struct.pack('<I', len(payload))+payload), out, operation)
                    if extra:
                        pick.assert_not_called()
                out.seek(0)
                host.read_message(out)
                reply = host.read_message(out)
                assert reply['type']=='folder'
                assert operation.output == (chosen if value==chosen and not extra else initial)
                assert bool(reply.get('error')) == bool(extra or value and not value.exists())
