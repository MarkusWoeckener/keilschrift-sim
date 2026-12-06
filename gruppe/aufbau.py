"""Assemble the four measured placements without stretching any stamp."""
import base64
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.interpolate import RegularGridInterpolator
from scipy.ndimage import map_coordinates

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
ref=ROOT/"referenzen/N5147-Keilgruppe.png"
box=(32,83,365,310)
pxmm=31.5
# Pixel coordinates refer to the existing 405 x 478 N5147 crop. The upper
# horizontal has the least well-preserved outline. Head coordinates are estimates.
placements=[("senkrecht",95,162,93.2),("waagerecht oben",138,135,3.2),
            ("waagerecht unten",149,218,3.2),("Winkelhaken",306,222,161)]
source=json.loads((ROOT/"web/stempel.js").read_text().split(" = ",1)[1].rstrip(";\n"))
raw=np.frombuffer(base64.b64decode(source["samples"]),dtype="<i2").reshape(source["height"],source["width"])
step=source["step"]
unit=source["unit"]
horizontal=raw.astype(float)*unit
settings=json.loads((ROOT/"vergleich/versuch.json").read_text())
assert settings["querschnitt_hoehe_mm"]==settings["querschnitt_halbbreite_mm"]==2.8
assert hashlib.sha256((ROOT/"vergleich/bilder/Keilvergleich.blend").read_bytes()).hexdigest()==source["sha256"]
run=HERE/"arbeit/haken-kontakt.txt"
with run.open() as f:
    nx,ny=map(int,f.readline().split())
    skin=np.loadtxt(f).reshape(ny,nx,3)
assert np.isfinite(skin).all()
xs=skin[0,:,0];ys=skin[:,0,1]
assert np.all(np.diff(xs)>0) and np.all(np.diff(ys)>0)
assert np.allclose(skin[:,:,0],xs[None,:]) and np.allclose(skin[:,:,1],ys[:,None])
iy,ix=np.indices(horizontal.shape)
xx=source["x0"]+ix*step;yy=source["y0"]+iy*step
spring=RegularGridInterpolator((ys,xs),skin[:,:,2],bounds_error=False,fill_value=0)
hook=spring((yy,xx))
edge=np.minimum.reduce([ix,iy,source["width"]-1-ix,source["height"]-1-iy])*step
t=np.clip(edge/.6,0,1)
hook=np.rint(hook*t*t*(3-2*t)/unit).astype("<i2")
hookdata={**source,"source":run.name,"sha256":hashlib.sha256(run.read_bytes()).hexdigest(),
          "angleDegrees":43,"penetrationMm":.65,"samples":base64.b64encode(hook).decode()}
(HERE/"winkelhaken.js").write_text("const winkelhaken = "+json.dumps(hookdata)+";\n",encoding="utf8")
hook=hook.astype(float)*unit

# Same two-pass chamfer extension and union rule as web/versuch.js.
def ceiling(z):
    distances=np.where(z<0,0.,np.inf)
    cols=np.arange(z.shape[1])
    for flip in (False,True):
        rows=distances[::-1,::-1] if flip else distances
        for j,row in enumerate(rows):
            if j:
                previous=rows[j-1]
                np.minimum(row,previous+1,out=row)
                row[1:]=np.minimum(row[1:],previous[:-1]+math.sqrt(2))
                row[:-1]=np.minimum(row[:-1],previous[1:]+math.sqrt(2))
            row[:]=np.minimum.accumulate(row-cols)+cols
    clearance=np.rint(np.maximum(0,distances-.5)*step/unit)*unit
    return np.where(z<0,z,np.minimum(32767*unit,np.maximum(z,clearance)))

wx=np.arange(-7,7.001,step);wy=np.arange(-5.5,5.501,step)
x,y=np.meshgrid(wx,wy)
rim=np.zeros(x.shape);limit=np.full(x.shape,10.)
single={}
shape_stats={}
for key,z in [("waagerecht",horizontal),("Winkelhaken",hook)]:
    idx_y,idx_x=np.where(z<-.02)
    shape_stats[key]={"laenge_mm":float(np.ptp(idx_x)*step),"breite_mm":float(np.ptp(idx_y)*step),
                      "min_mm":float(z.min()),"max_mm":float(z.max())}
center_x=(box[0]+box[2])/2;center_y=(box[1]+box[3])/2
for name,px,py,angle in placements:
    is_hook=name=="Winkelhaken"
    z=hook if is_hook else horizontal
    tipx=0 if is_hook else settings["spitze_x_mm"]
    dx=x-(px-center_x)/pxmm
    dy=y-(center_y-py)/pxmm
    yaw=math.radians(-angle)
    sx=(dx*math.cos(yaw)+dy*math.sin(yaw)+tipx-source["x0"])/step
    sy=(-dx*math.sin(yaw)+dy*math.cos(yaw)-source["y0"])/step
    values=map_coordinates(z,[sy,sx],order=1,mode="constant",cval=0)
    cap=map_coordinates(ceiling(z),[sy,sx],order=1,mode="constant",cval=10)
    cap=np.where(values<0,values,np.maximum(values,cap))
    rim=np.maximum(rim,values);limit=np.minimum(limit,cap)
    single[name]=values
height=np.minimum(rim,limit)
assert np.allclose(height[height<0],np.minimum.reduce(list(single.values()))[height<0])
assert all(np.any((z<-.12)&(np.abs(z-height)<.0001)) for z in single.values())
np.savez_compressed(HERE/"arbeit/gruppe.npz",x=wx,y=wy,z=height)
Image.open(ref).crop(box).save(HERE/"Original.png")
manifest={"foto":ref.name,"foto_ausschnitt":box,"pixel_je_modell_mm":pxmm,
          "platzierung_kopf_xy_im_foto_und_winkel_im_uhrzeigersinn":placements,
          "griffel_querschnitt_mm":[2.8,5.6],"material":"wie im waagerechten MPM-Versuch",
          "winkelhaken":{"neigung_grad":43,"eindringtiefe_mm":.65,"gitter_mm":.14,
                         "oberflaeche_sha256":hookdata["sha256"]},"stempel":shape_stats,
          "senkrecht":{"drehung_gegenueber_waagerecht_grad":90,"skalierung":1,
                       "modell_laenge_px":round(shape_stats["waagerecht"]["laenge_mm"]*pxmm,1),
                       "modell_breite_px":round(shape_stats["waagerecht"]["breite_mm"]*pxmm,1),
                       "foto_spannweite_sichtbar_px":[125,135],"foto_kopfbreite_px":[42,58],
                       "bezugsstellen":"Kopf bei (95,162), unteres Ende am nächsten Kopf um y=290 verdeckt"},
          "quelle_waagerecht_sha256":source["sha256"]}
(HERE/"Messung.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding="utf8")
print(json.dumps(shape_stats))
