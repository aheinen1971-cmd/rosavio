import time, urllib.error
from beta_video_handoff import ATELIER_W, ATELIER_L, transfer
from beta_plus_handoff import PREREQS, verify
from beta_watch import Client, stable

pairs = ((ATELIER_W,52094848135),(ATELIER_L,52094706571))

def check(c):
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
        print("Waiting for both published Beta prerequisites",attempt,flush=True)
        time.sleep(300)
    else:
        raise TimeoutError("Prerequisites not confirmed")
    for item,num in pairs:
        result=transfer(c,stable,item,num,True)
        print(item[0],result,flush=True)
        if result!="dispatched":
            raise ValueError(result)
