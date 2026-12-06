"""Retain historical desktop observations only for unchanged opening functions."""
import ast
import pathlib
import subprocess

BASE = '7e42a3583e627f0cc0199198370f91474973f1ae'
ROOT = pathlib.Path(__file__).resolve().parents[1]

def previous(path):
    return subprocess.check_output(['git', 'show', BASE + ':' + path], cwd=ROOT, text=True, encoding='utf8')

def function(source, name):
    nodes = [n for n in ast.walk(ast.parse(source)) if isinstance(n, ast.FunctionDef) and n.name == name]
    assert len(nodes) == 1, 'Unique opening function required'
    return ast.dump(nodes[0], include_attributes=False)

engine = 'native/video_finder/engine.py'
for name in ['open_saved', 'publish_video', 'downloads_folder']:
    assert function(previous(engine), name) == function((ROOT / engine).read_text(encoding='utf8'), name), 'Desktop baseline changed: ' + name
queue = 'media/queue.js'
def opening(source):
    return source[source.index('async function savedActions('):source.index('function addDownload(')].replace('\r\n', '\n')
assert opening(previous(queue)) == opening((ROOT / queue).read_text(encoding='utf8')), 'Browser opening actions changed'
sidebar = 'media/sidebar.js'
def sidebar_opening(source):
    # Keep folder action, queue attachment and forwarded open buttons byte-identical.
    marker = "document.querySelector('#folder').onclick"
    assert source.count(marker) == 1, 'Unique folder action required'
    return source[source.index(marker):].replace('\r\n','\n')
assert sidebar_opening(previous(sidebar)) == sidebar_opening((ROOT / sidebar).read_text(encoding='utf8')), 'Sidebar opening baseline changed'
print('Historical desktop observations retained for unchanged opening functions; new errors require current package proofs')
