from pathlib import Path
import struct
import sys
import time

def verify(executable, icon):
    data = icon.read_bytes()
    for attempt in range(11):
        try:
            binary = executable.read_bytes()
            break
        except PermissionError:
            if attempt == 10:
                raise
            time.sleep(1)
    reserved, kind, count = struct.unpack_from("<HHH", data)
    if reserved or kind != 1 or count != 10:
        raise ValueError("Expected the ten-size Windows rose")
    found = set()
    for i in range(count):
        w,h,length,start = struct.unpack_from("<BB6xII",data,6+i*16)
        frame = data[start:start+length]
        if w != h or len(frame) != length or not frame.startswith(b"\x89PNG\r\n\x1a\n") or frame not in binary:
            raise ValueError(f"Missing Windows rose resource at {w or 256}px in {executable.name}")
        found.add(w or 256)
    if found != {16,20,24,32,40,48,64,96,128,256}:
        raise ValueError("Unexpected Windows rose sizes")
    print(f"Verified ten Windows rose sizes in {executable.name}")

if __name__ == "__main__":
    verify(Path(sys.argv[1]), Path(sys.argv[2]))
