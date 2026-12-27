import time, urllib.error
from beta_video_handoff import EIGHT_W, EIGHT_L, transfer
from beta_plus_handoff import PREREQS, verify
from beta_watch import Client, stable

pairs = ((EIGHT_W,52032059772),(EIGHT_L,52032252152))

def check(c):
    run=c.api("actions/runs/52032091194")
    if run["head_sha"]!="cc5a53ca3e7db817cd6120b8be665f7120a8a107" or run["head_branch"]!="feature/menu-null27":
        raise ValueError("Unexpected Stable run")
    if run["status"]!="completed":
        return False
    for i in (1,0):
        item,num=pairs[i]
        state=verify(c,(num,item[2],*PREREQS[i][2:]))
        if state=="waiting":
            return False
        if state!="ready":
            raise ValueError(item[0]+" prerequisite failed")
    for item,num in pairs:
        if transfer(c,stable,item,num,False)!="ready":
            raise ValueError(item[0]+" preflight blocked")
    return True

if __name__=="__main__":
    c=Client()
    for attempt in range(64):
        try:
            if check(c):
                break
        except (urllib.error.URLError,TimeoutError) as err:
            print("Read failed",type(err).__name__,flush=True)
        print("Waiting for Stable qualification and both published Beta prerequisites",attempt,flush=True)
        time.sleep(300)
    else:
        raise TimeoutError("Prerequisites not confirmed")
    for item,num in pairs:
        result=transfer(c,stable,item,num,True)
        print(item[0],result,flush=True)
        if result!="dispatched":
            raise ValueError(result)
