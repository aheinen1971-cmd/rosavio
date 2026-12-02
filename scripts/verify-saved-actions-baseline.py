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
assert previous(sidebar).replace('\r\n','\n') == (ROOT / sidebar).read_text(encoding='utf8').replace('\r\n','\n'), 'Sidebar opening baseline changed'
print('Historical desktop observations retained for unchanged opening functions; new errors require current package proofs')
