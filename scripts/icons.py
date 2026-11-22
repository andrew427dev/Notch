"""Render the original scorecard mark with a safe maskable margin."""
import struct, zlib
from pathlib import Path
def chunk(tag, data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data)&0xffffffff)
for size in (192,512):
    data=bytearray()
    for y in range(size):
        data.append(0)
        for x in range(size):
            u,v=x/size,y/size
            flag=.37<u<.68 and .27<v<.47 and v<.47-(u-.37)*.38
            staff=.35<u<.38 and .27<v<.69
            green=((u-.50)/.23)**2+((v-.68)/.065)**2<1
            data.extend((206,233,152) if flag else (244,243,235) if staff or green else (16,63,52))
    out=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',size,size,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(data))+chunk(b'IEND',b'')
    Path(f'public/icon-{size}.png').write_bytes(out)
