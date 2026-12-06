"""Pair each full Blender render with the unchanged source crop at the same scale."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

folder = Path(__file__).resolve().parent
photo = Image.open(folder / "Original.png").convert("RGB")
heading = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 57)
for name in ("Draufsicht","Streiflicht"):
    render = Image.open(folder / (name+".png")).convert("RGB")
    w,h = render.size
    assert (w,h) == (4*photo.width,4*photo.height)
    plate = Image.new("RGB",(2*w+18,h+90),"#191a18")
    draw = ImageDraw.Draw(plate)
    draw.text((16,3),"Original · N5147 · Penn Museum",font=heading,fill="#fff8e8")
    draw.text((w+34,3),"Simulation · "+name,font=heading,fill="#fff8e8")
    plate.paste(photo.resize((w,h),Image.Resampling.LANCZOS),(0,90))
    plate.paste(render,(w+18,90))
    plate.save(folder / ("Vergleich-"+name+".png"))
