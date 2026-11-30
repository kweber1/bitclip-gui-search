"""Read the user's US 1.1 ROM. Never changes the ROM or game state.

Extracts collision/scene data and locates the actual map table in decompressed
code, avoiding the decompilation's US 1.0 model asset constants.
"""
from pathlib import Path
import hashlib
import json
import struct
import zlib

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "research" / "810"
ROM = ROOT / "roms" / "banjo.us.v11.z64"


class Assets:
    def __init__(self, rom):
        self.rom = rom
        self.count = struct.unpack_from(">I", rom, 0x5E90)[0]
        self.base = 0x5E98 + 8 * self.count
        self.entries = [struct.unpack_from(">IHH", rom, 0x5E98 + i * 8)
                        for i in range(self.count)]

    def get(self, index):
        offset, compressed, kind = self.entries[index]
        end = self.entries[index + 1][0]
        raw = self.rom[self.base + offset:self.base + end]
        if compressed:
            assert raw[:2] == b"\x11\x72"
            size = struct.unpack_from(">I", raw, 2)[0]
            data = zlib.decompress(raw[6:], -15)
            assert len(data) == size
        else:
            data = raw
        return data


def model(data):
    assert struct.unpack_from(">I", data)[0] == 11
    vo, co = struct.unpack_from(">I", data, 16)[0], struct.unpack_from(">I", data, 28)[0]
    vh = struct.unpack_from(">12h", data, vo)
    vertices = [struct.unpack_from(">3h", data, vo + 24 + i * 16) for i in range(vh[10])]
    result = {"vertex_header": vh, "vertices": vertices, "collision": None}
    if co:
        h = struct.unpack_from(">11h", data, co)
        cells = [struct.unpack_from(">2h", data, co + 24 + 4 * i) for i in range(h[8])]
        tri_base = co + 24 + 4 * h[8]
        tris = [struct.unpack_from(">4hI", data, tri_base + i * 12) for i in range(h[10])]
        assert all(0 <= t[j] < len(vertices) for t in tris for j in range(3))
        assert all(0 <= a and 0 <= n and a + n <= len(tris) for a, n in cells)
        result["collision"] = {"header": h, "cells": cells, "triangles": tris}
    return result


def nodes(data):
    """Decode the complete cube section using gsworld/gccube's tagged format."""
    assert data[:2] == b"\x01\x01"
    low = struct.unpack_from(">3i", data, 2)
    high = struct.unpack_from(">3i", data, 14)
    p = 26
    found = []
    for cx in range(low[0], high[0]+1):
        for cy in range(low[1], high[1]+1):
            for cz in range(low[2], high[2]+1):
                while data[p] != 1:
                    tag = data[p]
                    p += 1
                    if tag == 0:
                        p += 24
                    elif tag == 2:
                        p += 12
                    elif tag == 3:
                        if data[p] in (10, 6):
                            typ, count = data[p:p+2]
                            p += 2
                            if count:
                                assert data[p] == (11 if typ == 10 else 7), (hex(p), count, typ)
                                p += 1
                            for i in range(count):
                                x, y, z, bits, actor_id, marker, pad, ys, tail = struct.unpack_from(">3hHHBBII", data, p)
                                found.append({"offset": p, "storage_type": typ, "cube": [cx,cy,cz], "position": [x,y,z],
                                    "selector": bits >> 7, "category": (bits >> 1) & 63,
                                    "bit0": bits & 1, "actor_id": actor_id, "marker": marker,
                                    "yaw": ys >> 23, "scale_raw": ys & 0x7FFFFF, "tail": tail})
                                p += 20
                        if data[p] == 8:
                            count = data[p+1]
                            assert data[p+2] == 9 or count == 0
                            p += 2
                            if count:
                                p += 1 + count * 12
                    else:
                        raise ValueError(f"Unexpected cube tag {tag:#x} at {p-1:#x}")
                p += 1
    assert data[p] == 0, (hex(p), hex(data[p]))
    return found


def code_streams(rom, start):
    pos = start
    while True:
        pos = rom.find(b"\x11\x72", pos)
        if pos < 0:
            return
        size = struct.unpack_from(">I", rom, pos + 2)[0]
        if 64 <= size <= 4_000_000:
            try:
                obj = zlib.decompressobj(-15)
                data = obj.decompress(rom[pos + 6:], size + 1)
                if obj.eof and len(data) == size:
                    yield pos, data
            except zlib.error:
                pass
        pos += 2


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rom = ROM.read_bytes()
    assert hashlib.sha1(rom).hexdigest() == "ded6ee166e740ad1bc810fd678a84b48e245ab80"
    assets = Assets(rom)
    summary = {"rom_sha1": hashlib.sha1(rom).hexdigest(), "asset_count": assets.count,
               "models": {}, "scene_nodes": {}, "map_table_matches": [], "code_streams": []}
    for index, name in [(0x491, "note-door"), (0xD63, "ff-entrance-opaque"),
                        (0xD71, "ff-entrance-transparent"), (0xD62, "ccw-lobby"),
                        (0xD45, "furnace-fun"), (0xD6C, "dingpot-room-opaque"),
                        (0xD70, "dingpot-room-transparent")]:
        data = assets.get(index)
        parsed = model(data)
        (OUT / f"{name}.bin").write_bytes(data)
        (OUT / f"{name}.json").write_text(json.dumps(parsed), encoding="utf-8")
        with (OUT / f"{name}-collision.obj").open("w") as f:
            for v in parsed["vertices"]:
                f.write("v %s %s %s\n" % tuple(v))
            if parsed["collision"]:
                seen = set()
                for t in parsed["collision"]["triangles"]:
                    key = tuple(t[:3])
                    if key not in seen:
                        f.write("f %s %s %s\n" % tuple(j + 1 for j in key))
                        seen.add(key)
        c = parsed["collision"]
        summary["models"][name] = {"asset": hex(index), "bytes": len(data),
            "bounds": parsed["vertex_header"][:6], "vertices": len(parsed["vertices"]),
            "triangles_with_cell_duplicates": len(c["triangles"]) if c else 0,
            "unique_triangles": len(set(tuple(t) for t in c["triangles"])) if c else 0,
            "sha256": hashlib.sha256(data).hexdigest()}
    for map_id in (0x79, 0x80, 0x8E, 0x93):
        data = assets.get(map_id + 0x71C)
        (OUT / f"scene-{map_id:02x}.bin").write_bytes(data)
        summary["scene_nodes"][hex(map_id)] = nodes(data)
    # Data table entry starts map, opaque asset, transparent asset (3 x s16).
    needle = struct.pack(">3H", 0x80, 0xD63, 0xD71)
    start = assets.base + assets.entries[-1][0]
    for offset, data in code_streams(rom, start):
        summary["code_streams"].append({"rom_offset": hex(offset), "bytes": len(data)})
        (OUT / f"stream-{offset:08x}.bin").write_bytes(data)
        match = data.find(needle)
        if match >= 0:
            summary["map_table_matches"].append({"rom_offset": hex(offset), "decompressed_offset": hex(match),
                                                "entry_hex": data[match:match+24].hex()})
            (OUT / "core2-code.bin").write_bytes(data)
            # Neighboring entry names the actual 810-door room and models.
            tower = data.find(struct.pack(">3H", 0x93, 0xD6C, 0xD70))
            assert tower == match + 24
            summary["map_table_matches"].append({"rom_offset": hex(offset),
                "decompressed_offset": hex(tower), "entry_hex": data[tower:tower+24].hex()})
        # Source lair's cost table as a version-matching control.
        costs = struct.pack(">12H", 50,180,260,350,450,640,765,810,828,846,864,882)
        if data.find(costs) >= 0:
            summary["note_cost_table"] = {"rom_offset": hex(offset), "decompressed_offset": hex(data.find(costs))}
            (OUT / "lair-code.bin").write_bytes(data)
    (OUT / "extraction.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in summary.items() if k not in ("scene_nodes", "code_streams")}, indent=2))
    for mid, ns in summary["scene_nodes"].items():
        print(mid, "nodes", len(ns))
        for n in ns:
            if mid == "0x93" and n["category"] == 6:
                print(n)


if __name__ == "__main__":
    main()
