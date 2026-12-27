import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from public_comparison import render


def decode(source):
    return json.JSONDecoder().raw_decode(source.split("hubCompare=",1)[1])[0]


class Comparison(unittest.TestCase):
    def setUp(self):
        self.src = Path("docs/beta/hub-data.js").read_text("utf8")
        labels = {key:["Example"]*11 for key in decode(self.src)}
        self.stable = dict(a=32,s=12,h=5,n=10,t=20,v=50,extra=[False]*3,labels=labels)
        self.beta = dict(self.stable,extra=[True]*3)

    def test_equal_and_repeated(self):
        pairs = [[self.stable]*2,[self.beta]*2]
        text = render(self.src,pairs)
        self.assertEqual(text,render(text,pairs))
        data = decode(text)
        self.assertEqual(len(data),20)
        for heading,help_text,rows,shared,only in data.values():
            self.assertEqual(len(only),4)
            for name,a,b in rows:
                self.assertEqual(a,b)
                self.assertNotIn("{",a)
                self.assertTrue(a.strip())

    def test_split_and_promote(self):
        new = dict(self.beta,a=40,v=60)
        text = render(self.src,[[self.beta]*2,[new,self.beta]])
        for heading,help_text,rows,shared,only in decode(text).values():
            self.assertEqual(len(only),1)
            self.assertIn("40",rows[0][2])
            self.assertNotIn("40",rows[0][1])
            self.assertIn("Linux",rows[5][2])
            self.assertIn("60",rows[5][2])

    def test_missing_language(self):
        with self.assertRaises(ValueError):
            render(self.src.replace('hubCompare={"de":','hubCompare={"missing":'),[[self.stable]*2]*2)
