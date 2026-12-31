import beta_track as t
P,V,B="windows","163.0b7","beta/windows"
H="c8f30a91f8f651487c9c56a2830cab46a9b85b1d"
OLD=t.STUDIO_BASE[P]
route="actions/workflows/rosavio-windows-beta.yml"
def unique():
    if any(t.read(P,V,k+"-gruss27") for k in ("started","reserved")):
        return False
    if t.api(route+"/runs?branch=beta%2Fwindows&head_sha="+H)["total_count"]:
        return False
    for status in ("queued","pending","waiting","in_progress","requested"):
        t.require(not t.api(route+"/runs?branch=beta%2Fwindows&status="+status)["total_count"],"Windows busy")
    return True

def start():
    r=t.api("actions/runs/52985635343")
    t.require(r["head_sha"]==OLD and r["head_branch"]==B and r["path"]==".github/workflows/rosavio-windows-beta.yml"
              and r["status"]=="completed" and r["conclusion"]=="success","Predecessor unsuccessful")
    if not unique():return "Already handled"
    t.require(t.target()==V and t.api("git/ref/heads/prepared/gruss27-windows")["object"]["sha"]==H,"Changed release")
    before=t.candidate(P,V,True)
    t.require(before["source"] in (OLD,H),"Branch changed")
    if before["source"]==OLD:
        t.api("git/refs/heads/"+B,dict(sha=H,force=False),method="PATCH")
    fresh=t.candidate(P,V,True)
    t.require(fresh==dict(before,source=H) and t.target()==V,"Feed or branch changed")
    if not unique():return "Already handled"
    t.put(P,V,"reserved-gruss27",fresh)
    t.require(t.read(P,V,"reserved-gruss27")==fresh,"Reservation mismatch")
    t.api(route+"/dispatches",dict(ref=B,inputs=dict(source=H,firefox=V)))
    return "Windows greeting dispatched"
if __name__=="__main__":print(start())
