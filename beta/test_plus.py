import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"native/video_finder"))
import engine

class Sort(unittest.TestCase):
    def test_isolated_targets(self):
        with tempfile.TemporaryDirectory() as test:
            root=Path(test)/"Video Finder"
            self.assertEqual(root,engine.sorted_target(root,"off"))
            self.assertFalse(root.exists())
            with patch.object(engine.time,"strftime",return_value="2026-12-23"):
                for mode,name in (("site","youtube.com"),("date","2026-12-23")):
                    folder=engine.sorted_target(root,mode)
                    self.assertEqual(folder,root.resolve()/name)
                    for n in range(2):
                        source=Path(test)/"video.mp4"
                        source.write_bytes(b"fixture")
                        target=engine.publish_video(source,folder,"Rose")
                        self.assertEqual(target.parent,folder)
                        self.assertEqual(target.read_bytes(),b"fixture")
                    self.assertEqual(len(list(folder.glob("*.mp4"))),2)
            for mode in ("../escape","",False,None,"foo"):
                with self.assertRaises(ValueError):
                    engine.sorted_target(root,mode)

    def test_native_sort_protocol(self):
        import host, io, json, struct
        from unittest.mock import Mock
        operation = engine.Operation("unused")
        operation.start = Mock()
        def message(mode):
            data=json.dumps(dict(action="download",url="https://youtu.be/11111111111",selector="best",
                                 filenameTitle="Rose",sortMode=mode)).encode()
            return struct.pack("<I",len(data))+data
        host.serve(io.BytesIO(b"".join(message(x) for x in ["../../outside","site","date",True,{}])),io.BytesIO(),operation)
        self.assertEqual([x.args[-1] for x in operation.start.call_args_list],["site","date"])
