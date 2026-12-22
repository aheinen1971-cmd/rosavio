"""Generate platform branding from the channel's transparent stemmed rose."""
import pathlib, sys, base64
from PIL import Image

artwork_path = pathlib.Path(__file__).with_name('rose-channel.png')
rose = Image.open(artwork_path).convert('RGBA')
encoded = base64.b64encode(artwork_path.read_bytes()).decode('ascii')

def icon(size):
    return rose.resize((size, size), Image.Resampling.LANCZOS)

root = pathlib.Path(sys.argv[1])
count = 0
for file in root.rglob('*'):
    if file.suffix.lower() == '.png':
        with Image.open(file) as old:
            width, height = old.size
        if width == height:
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
        icon(256).save(file, format='ICO', sizes=[(n,n) for n in (16,24,32,48,64,128,256)])
        count += 1
    elif file.suffix.lower() == '.svg':
        if 'wordmark' in file.name:
            artwork = '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="60" viewBox="0 0 180 60"><text x="0" y="40" fill="#368aff" font-family="Segoe UI, sans-serif" font-size="26" font-weight="700">Rosavio Beta</text></svg>'
        else:
            artwork = f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><image width="512" height="512" href="data:image/png;base64,{encoded}"/></svg>'
        file.write_text(artwork, encoding='utf-8')
        count += 1
if rose is not None:
    # NSIS also needs a classic DIB representation of the installer icon.
    icon(256).save(root / 'rosavio-beta.ico', format='ICO', bitmap_format='bmp',
                   sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])
print(f'Generated {count} Rosavio Windows branding images')
