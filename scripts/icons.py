"""Rasterize the brand polygon on a mask-safe navy tile using scanline coverage."""
from pathlib import Path
import struct
from xml.etree import ElementTree
import zlib

PUBLIC = Path(__file__).resolve().parents[1] / "public"
MARK = ElementTree.parse(PUBLIC / "notch.svg").getroot()[0]
POINTS = [tuple(map(float, pair.split(","))) for pair in MARK.attrib["points"].split()]
NAVY = (24, 46, 65)
LIME = (211, 244, 124)
SAMPLES = 4

def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

def render(size):
    scale = size * 0.5625 / 64
    offset = size * (1 - 0.5625) / 2
    points = [(x * scale + offset, y * scale + offset) for x, y in POINTS]
    edges = list(zip(points, points[1:] + points[:1]))
    palette = [bytes(round(lo + (hi - lo) * count / SAMPLES**2) for lo, hi in zip(NAVY, LIME))
               for count in range(SAMPLES**2 + 1)]
    data = bytearray()
    for row in range(size):
        coverage = [0] * size
        for sub in range(SAMPLES):
            y = row + (sub + 0.5) / SAMPLES
            crossings = sorted(x1 + (y-y1)*(x2-x1)/(y2-y1) for (x1,y1),(x2,y2) in edges
                               if min(y1,y2) <= y < max(y1,y2))
            for start, end in zip(crossings[::2], crossings[1::2]):
                for sample in range(int(start*SAMPLES), int(end*SAMPLES)+1):
                    if start <= (sample+0.5)/SAMPLES < end:
                        coverage[sample//SAMPLES] += 1
        data.append(0)
        data.extend(b"".join(palette[n] for n in coverage))
    header = struct.pack(">2I5B", size, size, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(data)) + chunk(b"IEND", b"")

for size in (180, 192, 512):
    (PUBLIC / f"icon-{size}.png").write_bytes(render(size))
