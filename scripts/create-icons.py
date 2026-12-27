"""Generate simple original Rosavio artwork for Windows branding resources."""
import base64
import math
import pathlib
import sys
from PIL import Image, ImageDraw

# Optional finished Beta artwork, packaged with the same resource sizes.
rose = None
if len(sys.argv) == 3:
    artwork_path = pathlib.Path(sys.argv[2])
    rose = Image.open(artwork_path).convert('RGBA')
    encoded = base64.b64encode(artwork_path.read_bytes()).decode('ascii')

def icon(size):
    if rose is not None:
        return rose.resize((size, size), Image.Resampling.LANCZOS)
    scale = 4
    n = size * scale
    im = Image.new('RGBA', (n, n))
    draw = ImageDraw.Draw(im)
    draw.rounded_rectangle((0, 0, n - 1, n - 1), radius=n * .23, fill='#111b30')
    for index in range(7):
        angle = index * math.tau / 7 - math.pi / 2
        cx = n * (.5 + .24 * math.cos(angle))
        cy = n * (.5 + .24 * math.sin(angle))
        r = n * .225
        draw.ellipse((cx-r, cy-r, cx+r, cy+r), fill=('#f582a2' if index % 2 else '#ea557e'))
    r = n * .15
    draw.ellipse((n*.5-r, n*.5-r, n*.5+r, n*.5+r), fill='#ffd4a5')
    return im.resize((size, size), Image.Resampling.LANCZOS)

root = pathlib.Path(sys.argv[1])
# Windows shortcuts use icon zero from the installed executable.
channel = "beta" if len(sys.argv) == 3 else "stable"
with Image.open(pathlib.Path(__file__).with_name(f"windows-rose-{channel}.png")) as artwork:
    win_rose = artwork.convert("RGBA")
win_sizes = [(n, n) for n in (16, 20, 24, 32, 40, 48, 64, 96, 128, 256)]
count = 0
for file in root.rglob('*'):
    if file.suffix.lower() == '.png':
        with Image.open(file) as old:
            width, height = old.size
        if file.name in ("VisualElements_70.png", "VisualElements_150.png"):
            win_rose.resize((width, height), Image.Resampling.LANCZOS).save(file)
        elif width == height:
            icon(width).save(file)
        else:
            # Installer/header art: center the Rosavio mark on an original background.
            canvas = Image.new('RGBA', (width, height), '#111b30')
            mark = icon(min(width, height))
            canvas.alpha_composite(mark, ((width-mark.width)//2, (height-mark.height)//2))
            canvas.save(file)
        count += 1
    elif file.suffix.lower() == '.icns':
        icon(1024).save(file, format='ICNS')
        count += 1
    elif file.suffix.lower() == '.ico':
        if file.name.lower() in ("firefox.ico", "firefox64.ico"):
            win_rose.save(file, format="ICO", sizes=win_sizes)
        else:
            icon(256).save(file, format="ICO", sizes=[(n,n) for n in (16,24,32,48,64,128,256)])
        count += 1
    elif file.suffix.lower() == '.svg':
        if 'wordmark' in file.name:
            artwork = '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="60" viewBox="0 0 180 60"><text x="0" y="46" fill="#ea557e" font-family="Segoe UI, sans-serif" font-size="52" font-weight="700">Rosavio</text></svg>'
            if rose is not None:
                artwork = artwork.replace('52','26').replace('46','40').replace('#ea557e','#368aff').replace('Rosavio','Rosavio Beta')
        elif rose is not None:
            artwork = f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><image width="512" height="512" href="data:image/png;base64,{encoded}"/></svg>'
        else:
            petals = ''.join(f'<circle cx="{256+122.88*math.cos(i*math.tau/7-math.pi/2):.2f}" cy="{256+122.88*math.sin(i*math.tau/7-math.pi/2):.2f}" r="115.2" fill="{("#f582a2" if i%2 else "#ea557e")}"/>' for i in range(7))
            artwork = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="118" fill="#111b30"/>{petals}<circle cx="256" cy="256" r="76.8" fill="#ffd4a5"/></svg>'
        file.write_text(artwork, encoding='utf-8')
        count += 1
if rose is not None:
    # NSIS also needs a classic DIB representation of the installer icon.
    win_rose.save(root / 'rosavio-beta.ico', format='ICO', bitmap_format='bmp',
                   sizes=win_sizes)
print(f'Generated {count} Rosavio Windows branding images')
