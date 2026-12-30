# SPDX-License-Identifier: MPL-2.0
import json
from pathlib import Path
import subprocess
import unittest

from control.downloads import code, HERE


class FiveTools(unittest.TestCase):
    def test_all_languages(self):
        rows = [s.split('|') for s in (HERE/'five.txt').read_text('utf8').splitlines()]
        expected = json.loads((HERE.parents[1]/'scripts/requested-languages.json').read_text('utf8'))['locales']
        self.assertEqual(len(rows),20)
        self.assertEqual(set(expected), {r[0] for r in rows})
        for row in rows:
            self.assertEqual(len(row),11)
            self.assertTrue(all(x.strip() for x in row))
        self.assertEqual(len(set(r[1] for r in rows)),20)

    def test_download_routes(self):
        script=code()+"""
const assert = require("node:assert/strict");
let enabled=true,link=false;
const Services={prefs:{getBoolPref:()=>enabled},locale:{}};
const Ci={nsIFile:{DIRECTORY_TYPE:1}};
function directory(name="root"){
 return {name,clone(){return directory(this.name)},append(s){this.name=s},
 exists:()=>true,isSymlink:()=>link,isDirectory:()=>true,isWritable:()=>true,
 normalize(){},parent:{equals:x=>x.name==="root"}};
}
const root=directory();
for(const line of process.argv[1].trim().split(/\\r?\\n/)){
 const row=line.split("|");
 Services.locale.appLocaleAsBCP47=row[0];
 for(const [leaf,want] of [["a.PDF","PDF"],["a.b.JpG",row[7]],["a.mkv",row[8]],["a.mp4",row[8]],["a.pdf.exe","root"],["a","root"]]){
   assert.equal(rosavioTypeFolder(root,leaf).name,want);
 }
 enabled=false;
 assert.equal(rosavioTypeFolder(root,"private.pdf"),root);
 enabled=true;link=true;
 assert.equal(rosavioTypeFolder(root,"a.pdf"),root);
 link=false;
 assert.equal(root.name,"root");
}
"""
        subprocess.run(["node","-e",script,(HERE/'five.txt').read_text('utf8')],check=True)

    def test_no_automatic_undo_of_unrelated_tabs(self):
        text=(HERE/'five.js').read_text('utf8')
        self.assertIn('row.state?.extData?.[batchKey]===token',text)
        self.assertIn('undoCloseById(row.closedId,false,window)',text)
        self.assertNotIn('undoCloseTab(',text)
