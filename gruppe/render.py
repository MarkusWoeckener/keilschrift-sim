"""Render both views from the same mesh and camera, starting from Keilvergleich.blend."""
import json
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

folder = Path(__file__).resolve().parent
config = json.loads((folder / "Messung.json").read_text(encoding="utf8"))
scene = bpy.context.scene
camera = scene.camera
sun = next(obj for obj in scene.objects if obj.type == "LIGHT")
reed = next(obj for obj in scene.objects if obj.name.startswith("Schilfgriffel"))
material = next(mat for mat in bpy.data.materials if mat.name.startswith("Feuchter Ton"))
for obj in list(scene.objects):
    if obj not in (sun, camera, reed):
        bpy.data.objects.remove(obj, do_unlink=True)

with np.load(folder / "arbeit/gruppe.npz") as field:
    x, y = np.meshgrid(field["x"], field["y"])
    z = field["z"]
vertices = np.stack((x,y,z), axis=-1).reshape(-1,3)
ny,nx = z.shape
a = np.arange(nx*ny).reshape(ny,nx)[:-1,:-1].ravel()
faces = np.column_stack((a,a+1,a+nx+1,a+nx))
mesh = bpy.data.meshes.new("Tonoberfläche nach Abheben")
mesh.from_pydata(vertices.tolist(), [], faces.tolist())
mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), dtype=bool))
mesh.update()
clay = bpy.data.objects.new("N5147 · vier Abdrücke", mesh)
scene.collection.objects.link(clay)
mesh.materials.append(material)
assert len(mesh.vertices) == z.size

left,top,right,bottom = config["foto_ausschnitt"]
pxmm = config["pixel_je_modell_mm"]
old_tip = reed.data.vertices[0].co.copy()
for name,px,py,angle in config["platzierung_kopf_xy_im_foto_und_winkel_im_uhrzeigersinn"]:
    hook = name == "Winkelhaken"
    depth, pitch = (.65,43) if hook else (.85,11)
    target = Vector(((px-(left+right)/2)/pxmm, ((top+bottom)/2-py)/pxmm, -depth))
    obj = bpy.data.objects.new("Griffel · " + name, reed.data)
    scene.collection.objects.link(obj)
    obj.matrix_world = (Matrix.Translation(target) @ Matrix.Rotation(math.radians(-angle),4,"Z")
                        @ Matrix.Rotation(math.radians(11-pitch),4,"Y") @ Matrix.Translation(-old_tip))
    obj["Neigung in Grad"] = pitch
    obj["Eindringtiefe in mm"] = depth
    obj.display_type = "WIRE"
    obj.hide_render = True
    obj.hide_set(True)
    assert ((obj.matrix_world @ old_tip)-target).length < .00001
bpy.data.objects.remove(reed, do_unlink=True)
photo = bpy.data.images.load(str(folder / "Original.png"))
photo.use_fake_user = True
photo.pack()
scene["Tiefster Punkt nach Abheben (mm)"] = float(z.min())
scene["Höchster Punkt nach Abheben (mm)"] = float(z.max())
camera.location = (0,0,15)
camera.rotation_euler = (0,0,0)
camera.data.ortho_scale = (right-left)/pxmm
scene.render.resolution_x = (right-left)*4
scene.render.resolution_y = (bottom-top)*4
scene.render.resolution_percentage = 100
scene.cycles.samples = 24
for frame,name,position in [(1,"Draufsicht",(-4,3.5,6)),(2,"Streiflicht",(-6,3,1.45))]:
    sun.location = position
    sun.rotation_euler = (-Vector(position)).to_track_quat("-Z","Y").to_euler()
    sun.keyframe_insert(data_path="rotation_euler",frame=frame)
    scene.timeline_markers.new(name,frame=frame)
scene.frame_end = 2
scene.frame_set(1)
bpy.context.view_layer.objects.active = clay
clay.select_set(True)
scene.render.filepath = "//Draufsicht.png"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(folder / "N5147.blend"),compress=True)
for frame,name in [(1,"Draufsicht"),(2,"Streiflicht")]:
    scene.frame_set(frame)
    scene.render.filepath = str(folder / (name+".png"))
    bpy.ops.render.render(write_still=True)
