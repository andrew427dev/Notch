"""Export smaller install icons from the 512px Figma master (authoring only)."""
from pathlib import Path
from PIL import Image

public = Path(__file__).resolve().parents[1] / "public"
with Image.open(public / "icon-512.png") as master:
    if master.size != (512, 512):
        raise ValueError("Export the 512px icon frame at 1× before resizing")
    if master.convert("RGBA").getchannel("A").getextrema() != (255, 255):
        raise ValueError("The maskable icon needs an opaque background")
    for size in (180, 192):
        icon = master.convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
        icon.save(public / f"icon-{size}.png", optimize=True)
