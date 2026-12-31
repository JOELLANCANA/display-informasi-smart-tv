from PIL import Image, ImageDraw, ImageFont
import pathlib
out = pathlib.Path(__file__).resolve().parent.parent / "res/mipmap-xxxhdpi"
out.mkdir(parents=True, exist_ok=True)
S = 512
img = Image.new("RGB", (S, S), (6, 62, 44))
d = ImageDraw.Draw(img)
for i in range(S):
    d.line([(0, i), (S, i)], fill=(5 + i // 8, 50 + i // 6, 36 + i // 10))
d.rounded_rectangle([56, 96, 456, 356], radius=36, outline=(243, 217, 123), width=14)
d.rectangle([56, 356, 456, 392], fill=(201, 162, 39))
try:
    f1 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 120)
    f2 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 52)
except Exception:
    f1 = f2 = ImageFont.load_default()
d.text((S/2, 215), "TV", font=f1, fill=(255,255,255), anchor="mm")
d.text((S/2, 438), "DISPLAY", font=f2, fill=(243,217,123), anchor="mm")
img.save(out / "ic_launcher.png")
print("icon ok")
