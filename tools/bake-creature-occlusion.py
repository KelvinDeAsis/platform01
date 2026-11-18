"""Blender background bake: short-range ambient occlusion in GLB vertex order."""
import json
import math
from pathlib import Path
import struct
from mathutils import Vector
from mathutils.bvhtree import BVHTree

folder = Path(__file__).resolve().parents[1] / "assets/creature"
glb = (folder / "lrt-game-creature.glb").read_bytes()
size = struct.unpack_from("<I", glb, 12)[0]
doc = json.loads(glb[20:20 + size])
binary = memoryview(glb)[28 + size:]


def accessor(index):
    acc = doc["accessors"][index]
    view = doc["bufferViews"][acc["bufferView"]]
    count = {"SCALAR": 1, "VEC3": 3}[acc["type"]]
    fmt = "<" + {5123: "H", 5125: "I", 5126: "f"}[acc["componentType"]] * count
    start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = view.get("byteStride", struct.calcsize(fmt))
    return [struct.unpack_from(fmt, binary, start + i * stride) for i in range(acc["count"])]


positions, normals, triangles = [], [], []
for mesh in doc["meshes"]:
    for part in mesh["primitives"]:
        offset = len(positions)
        positions.extend(map(Vector, accessor(part["attributes"]["POSITION"])))
        normals.extend(map(Vector, accessor(part["attributes"]["NORMAL"])))
        indices = [offset + i for i, in accessor(part["indices"])]
        triangles.extend(zip(indices[::3], indices[1::3], indices[2::3]))

tree = BVHTree.FromPolygons(positions, triangles, all_triangles=True)
samples = []
for i in range(24):
    radius = math.sqrt((i + .5) / 24)
    angle = i * math.pi * (3 - math.sqrt(5))
    samples.append((radius * math.cos(angle), radius * math.sin(angle), math.sqrt(1 - radius**2)))
out = bytearray()
for point, n in zip(positions, normals):
    n.normalize()
    a = n.orthogonal().normalized()
    b = n.cross(a)
    blocked = 0
    for x, y, z in samples:
        _, _, _, distance = tree.ray_cast(point + .002 * n, x * a + y * b + z * n, .23)
        if distance is not None:
            blocked += 1 - distance / .23
    out.append(round(255 * (1 - blocked / len(samples))))
assert len(out) == len(positions) and min(out) < 100 and max(out) == 255
(folder / "vertex-occlusion.bin").write_bytes(out)
