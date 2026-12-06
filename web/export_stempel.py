"""Export the relaxed Blender surface, in its local millimetre coordinates."""
import base64
import hashlib
import json
import struct
from pathlib import Path

import bpy
from mathutils.bvhtree import BVHTree

source = Path(bpy.data.filepath)
model, = [obj for obj in bpy.context.scene.objects if obj.name.startswith("Simulation ·")]
mesh = model.data
surface = [tuple(p.vertices) for p in mesh.polygons if p.use_smooth]
assert surface and all(len(f) == 3 for f in surface)
tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], surface, all_triangles=True)
step = .025
x0, y0 = -5.6, -3.2
width, height = 449, 257
values = bytearray()
extrema = [0, 0]
for j in range(height):
    for i in range(width):
        x, y = x0+i*step, y0+j*step
        hit = tree.ray_cast((x,y,1), (0,0,-1), 3)[0]
        # Blend away the small motion at the boundary of the finite clay sample.
        edge = min(i,j,width-1-i,height-1-j)*step
        t = min(1,edge/.6)
        value = round(hit.z*t*t*(3-2*t)*10000) if hit else 0
        extrema = [min(extrema[0],value), max(extrema[1],value)]
        values.extend(struct.pack("<h",value))
assert extrema[0] < -7800 and extrema[1] > 1550, extrema
data = dict(width=width, height=height, x0=x0, y0=y0, step=step, unit=.0001,
            source=source.name, sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
            samples=base64.b64encode(values).decode("ascii"))
Path(__file__).with_name("stempel.js").write_text("const stempel = "+json.dumps(data)+";\n",encoding="ascii")
print("Stempel in mm:", [v*.0001 for v in extrema])
