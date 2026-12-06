"""Background Blender build. Run with -- <surface grid> <output directory>."""
import json
import math
import os
import subprocess
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
surface_file, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
output.mkdir(parents=True, exist_ok=True)
settings = json.loads((HERE / "versuch.json").read_text())
if str(surface_file) == "berechnen":
    work = HERE / "arbeit"
    work.mkdir(exist_ok=True)
    surface_file = work / "endzustand.txt"
    command = [str(work/"ton.exe"), str(settings["gitter_mm"]), str(settings["winkel_grad"]),
               str(settings["eindringtiefe_mm"]), str(settings["spitze_x_mm"]),
               str(settings["querschnitt_hoehe_mm"]/settings["querschnitt_halbbreite_mm"]),
               str(settings["geschwindigkeitsfaktor"]), str(surface_file)]
    with (work/"endzustand.log").open("w") as report:
        subprocess.run(command, env={**os.environ, "OMP_NUM_THREADS":"6"}, stdout=report, check=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 0.001
scene.unit_settings.length_unit = "MILLIMETERS"
scene.render.engine = "CYCLES"
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.render.threads_mode = "FIXED"
scene.render.threads = 8
scene.render.resolution_x = 1380
scene.render.resolution_y = 940
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
world = bpy.data.worlds.new("Indirektes Tageslicht")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (.75,.79,.85,1)
world.node_tree.nodes["Background"].inputs[1].default_value = .22


def mesh_object(name, vertices, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    assert not mesh.validate(), name
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj


def flat_block(name, width, height, thickness):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.name = name
    for vert in obj.data.vertices:
        x,y,z=vert.co
        vert.co=(x*width,y*height,(z-.5)*thickness)
    return obj


angle = math.radians(settings["winkel_grad"])
tip = Vector((settings["spitze_x_mm"], 0, -settings["eindringtiefe_mm"]))
axis = Vector((math.cos(angle),0,math.sin(angle)))
up = Vector((-math.sin(angle),0,math.cos(angle)))
shoulder = tip + settings["querschnitt_hoehe_mm"]*up
half = Vector((0,settings["querschnitt_halbbreite_mm"],0))
end = [tip, shoulder+half, shoulder-half]
reed = mesh_object("Schilfgriffel · tiefste Stellung", end + [v+settings["griffellaenge_mm"]*axis for v in end],
                   [(2,1,0),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)])
reed.display_type = "WIRE"
reed["Haltung in Grad"] = settings["winkel_grad"]
reed["Eindringtiefe in mm"] = -tip.z
reed.hide_render = True

with surface_file.open() as stream:
    nx, ny = map(int, stream.readline().split())
    positions = np.loadtxt(stream).reshape(ny,nx,3)
assert np.isfinite(positions).all()
# The bottom and lateral support are remote from the crop. Match both sample sizes.
width = positions[ny//2,-1,0]-positions[ny//2,0,0]
height = positions[-1,nx//2,1]-positions[0,nx//2,1]
depth = 2.4
material = bpy.data.materials.new("Feuchter Ton · identisch in beiden Proben")
material.use_nodes = True
nodes = material.node_tree.nodes
links = material.node_tree.links
bsdf = nodes.get("Principled BSDF")
bsdf.inputs["Roughness"].default_value = .74
coord = nodes.new("ShaderNodeTexCoord")
noise = nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value = 13
noise.inputs["Detail"].default_value = 2.2
links.new(coord.outputs["Object"],noise.inputs["Vector"])
ramp = nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color=(.29,.145,.069,1)
ramp.color_ramp.elements[1].color=(.37,.204,.102,1)
links.new(noise.outputs["Fac"],ramp.inputs[0])
links.new(ramp.outputs[0],bsdf.inputs["Base Color"])
bump = nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value=.14
bump.inputs["Distance"].default_value=.015
links.new(noise.outputs["Fac"],bump.inputs["Height"])
links.new(bump.outputs[0],bsdf.inputs["Normal"])

geo = flat_block("Geometrie · Volumen des Griffels abgezogen",width,height,depth)
geo.data.materials.append(material)
cut=geo.modifiers.new("Unverformter Ton minus Schilfgriffel","BOOLEAN")
cut.operation="DIFFERENCE"
cut.solver="EXACT"
cut.object=reed
bpy.context.view_layer.objects.active=geo
bpy.ops.object.modifier_apply(modifier=cut.name)
assert any(abs(v.co.z-tip.z)<1e-4 for v in geo.data.vertices), "Eindringtiefe der Differenz"
reed.hide_set(True)

def projected_area(a,b,c):
    return np.cross(b-a,c-a)[:,:,2]


p,q,r,s=positions[:-1,:-1],positions[:-1,1:],positions[1:,1:],positions[1:,:-1]
pr=np.minimum(projected_area(p,q,r),projected_area(p,r,s))
qs=np.minimum(projected_area(p,q,s),projected_area(q,r,s))
assert (np.maximum(pr,qs)>0).all(), "Die freie Oberfläche ist nicht eindeutig triangulierbar"
use_pr=(qs<=0)|((pr>0)&(np.sum((p-r)**2,axis=2)<=np.sum((q-s)**2,axis=2)))
faces=[]
for j in range(ny-1):
    for i in range(nx-1):
        a=j*nx+i
        b,c,d=a+1,a+nx+1,a+nx
        faces.extend(((a,b,c),(a,c,d)) if use_pr[j,i] else ((a,b,d),(b,c,d)))
skin_face_count=len(faces)
verts=positions.reshape(-1,3).tolist()
border=list(range(nx))+[j*nx+nx-1 for j in range(1,ny)]+list(range(nx*ny-2,(ny-1)*nx-1,-1))+[j*nx for j in range(ny-2,0,-1)]
bottom=[]
for a in border:
    bottom.append(len(verts))
    verts.append((verts[a][0],verts[a][1],-depth))
for i,a in enumerate(border):
    j=(i+1)%len(border)
    faces.append((a,bottom[i],bottom[j],border[j]))
faces.append(tuple(reversed(bottom)))
sim=mesh_object("Simulation · freie Oberfläche nach Entlastung",verts,faces)
sim.data.materials.append(material)
for face in list(sim.data.polygons)[:skin_face_count]:
    face.use_smooth=True

def aim(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()


cam_data=bpy.data.cameras.new("Orthografische Makroansicht")
cam=bpy.data.objects.new("Vergleichskamera",cam_data)
scene.collection.objects.link(cam)
scene.camera=cam
cam_data.type="ORTHO"
cam_data.ortho_scale=6.95
light=bpy.data.lights.new("Vergleichslicht","SUN")
sun=bpy.data.objects.new("Gerichtetes Licht",light)
scene.collection.objects.link(sun)
light.energy=3.3
light.angle=math.radians(6)
center=(.15,0,-.09)
for view,eye,light_pos in [
    ("oben",(.15,0,14),(-4,3.5,7)),
    ("streiflicht",(1.05,-8.0,12.6),(-6,3,1.45)),
]:
    cam.location=eye
    aim(cam,center)
    sun.location=light_pos
    aim(sun,(0,0,0))
    for model,obj in [("geometrisch",geo),("simuliert",sim)]:
        geo.hide_render=obj!=geo
        sim.hide_render=obj!=sim
        scene.render.filepath=str((output/f"{view}-{model}.png").resolve())
        bpy.ops.render.render(write_still=True)

# Leave the editable comparison with both specimens visible in the same overview.
geo.hide_render=False
sim.hide_render=False
geo.location.x=-6
reed.location.x=-6
sim.location.x=6
cam.location=(0,-10,20)
aim(cam,(0,0,0))
cam_data.ortho_scale=24
scene.render.filepath="//Uebersicht.png"
for obj in bpy.context.selected_objects:
    obj.select_set(False)
bpy.context.view_layer.objects.active=sim
sim.select_set(True)
for area in bpy.context.screen.areas:
    if area.type=="VIEW_3D":
        area.spaces.active.region_3d.view_perspective="CAMERA"
        area.spaces.active.shading.color_type="MATERIAL"
material.diffuse_color=(.55,.34,.19,1)
scene["Materialmodell"]="3D-MPM, elastoplastisch, von Mises; Modellversuch ohne Tonkalibrierung"
scene["Kontakt"]="Starrer dreikantiger Griffel, reibungsfrei; vertikale Bewegung"
scene["Tiefster Punkt nach Abheben (mm)"]=float(positions[:,:,2].min())
scene["Höchster Punkt nach Abheben (mm)"]=float(positions[:,:,2].max())
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str((output/"Keilvergleich.blend").resolve()))
