"""Compose both zoomable comparison plates from the full-size Blender renders."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
font = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 53)
small = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 34)
labels = ["Geometrischer Abdruck", "Simulierter Abdruck"]
photo = Image.open(root.parent / "referenzen/N5147-Keilgruppe.png").convert("RGB")

for view,title in [("oben","Draufsicht"),("streiflicht","Streiflicht")]:
    specimens=[Image.open(root/"bilder"/f"{view}-{kind}.png").convert("RGB")
               for kind in ("geometrisch","simuliert")]
    w,h=specimens[0].size
    gap=18
    ref_width=round(photo.width*h/photo.height) if view=="oben" else 0
    board=Image.new("RGB",(2*w+3*gap+(ref_width+gap if ref_width else 0),h+171),"#191a18")
    draw=ImageDraw.Draw(board)
    for index,(img,label) in enumerate(zip(specimens,labels)):
        x=gap+index*(gap+w)
        draw.text((x+12,8),label,font=font,fill="#fff8e8")
        board.paste(img,(x,86))
        # Horizontal image scale is unchanged by camera elevation (orthographic).
        y=h+124
        draw.line((x+14,y,x+14+round(w/6.95),y),fill="white",width=6)
        draw.text((x+32+round(w/6.95),y-25),"1 mm",font=small,fill="white")
    if ref_width:
        x=2*(w+gap)+gap
        draw.text((x+12,8),"Original · N5147",font=font,fill="#fff8e8")
        board.paste(photo.resize((ref_width,h),Image.Resampling.LANCZOS),(x,86))
        draw.text((x+8,h+99),"Foto © Penn Museum · eigener Maßstab",font=small,fill="white")
    board.save(root/(title+".png"))
