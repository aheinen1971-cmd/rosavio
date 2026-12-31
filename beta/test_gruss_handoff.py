import gruss_handoff as h
from unittest.mock import patch
def test(case):
    state={}
    calls=[]
    def api(path,body=None,method=None):
        if path.startswith("actions/runs/"):
            return dict(head_sha=h.OLD,head_branch=h.B,path=".github/workflows/rosavio-windows-beta.yml",status="completed",conclusion="failure" if case=="failed" else "success")
        if path.startswith("git/ref/"):return {"object":{"sha":"bad" if case=="wrong" else h.H}}
        if method=="PATCH":
            assert body==dict(sha=h.H,force=False)
            state["head"]=h.H
        elif path.endswith("/dispatches"):calls.append(body)
        else:return {"total_count":int((case=="busy" and "status=queued" in path) or (case=="duplicate" and "head_sha" in path))}
    if case=="reserved":state["reserved-gruss27"]=True
    with patch.object(h.t,"target",lambda:h.V),patch.multiple(h.t,api=api,read=lambda p,v,k:state.get(k),put=lambda p,v,k,d:state.update({k:d}),candidate=lambda *a:dict(source=state.get("head",h.OLD),previous="1",firefox=h.V)):
        try:h.start();h.start()
        except ValueError:assert case in ("failed","busy","wrong")
        assert calls==([dict(ref=h.B,inputs=dict(source=h.H,firefox=h.V))] if case=="ok" else [])
for c in ("ok","failed","busy","wrong","duplicate","reserved"):test(c)
print("6 scenarios passed")

