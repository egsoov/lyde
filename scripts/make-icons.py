#!/usr/bin/env python3
"""Генерирует логотип и все иконки lyde из одной геометрии (нужен Pillow).

    pip install pillow && python3 scripts/make-icons.py

Результат: ui/logo.svg, ui/logo-mark.svg, src-tauri/icons/* (png, icns, ico), монохромный значок трея для macOS.
"""
import os, shutil, subprocess, sys
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ICONS = os.path.join(ROOT, 'src-tauri', 'icons')
PEACH, SEA, NIGHT = (0xF3, 0xD5, 0xBD), (0x8F, 0xB0, 0xD5), (0x23, 0x28, 0x31)

# Волна в системе координат 64x64: два кубических сегмента (второй зеркальный, как «S» в SVG)
WAVE_D = 'M0 40C11 33 21 33 32 40S53 47 64 40V64H0Z'
SEGS = [((0, 40), (11, 33), (21, 33), (32, 40)), ((32, 40), (43, 47), (53, 47), (64, 40))]

def bez(p0, p1, p2, p3, n=48):
    out = []
    for i in range(n + 1):
        t = i / n; u = 1 - t
        out.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0],
                    u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
    return out

def wave_poly():
    pts = []
    for s in SEGS:
        pts += bez(*s)
    return pts + [(64, 64), (0, 64)]

def orb(size, bg=None, ring=None, ss=4):
    """Круг: персиковый, нижняя часть залита голубой волной. size — сторона в пикселях."""
    n = size * ss
    k = n / 64.0
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([2*k, 2*k, 62*k, 62*k], fill=PEACH + (255,))
    mask = Image.new('L', (n, n), 0)
    ImageDraw.Draw(mask).polygon([(x*k, y*k) for x, y in wave_poly()], fill=255)
    circ = Image.new('L', (n, n), 0)
    ImageDraw.Draw(circ).ellipse([2*k, 2*k, 62*k, 62*k], fill=255)
    from PIL import ImageChops
    mask = ImageChops.multiply(mask, circ)
    img.paste(Image.new('RGBA', (n, n), SEA + (255,)), (0, 0), mask)
    return img.resize((size, size), Image.LANCZOS)

def app_icon(size, inset):
    """Тёмная скруглённая плитка с логотипом. inset — отступ плитки от края (доля размера)."""
    ss = 4
    n = size * ss
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    a = n * inset
    b = n - a
    ImageDraw.Draw(img).rounded_rectangle([a, a, b, b], radius=(b - a) * 0.225, fill=NIGHT + (255,))
    img = img.resize((size, size), Image.LANCZOS)
    o = int(size * (1 - 2*inset) * 0.58)
    mark = orb(o)
    img.alpha_composite(mark, ((size - o)//2, (size - o)//2))
    return img

def tray_template(size=44, ss=8):
    """Монохромный значок для строки меню macOS (template image): только альфа-канал."""
    n = size * ss
    k = n / 64.0
    img = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([4*k, 4*k, 60*k, 60*k], outline=(0, 0, 0, 255), width=int(4.2*k))
    mask = Image.new('L', (n, n), 0)
    ImageDraw.Draw(mask).polygon([(x*k, y*k) for x, y in wave_poly()], fill=255)
    circ = Image.new('L', (n, n), 0)
    ImageDraw.Draw(circ).ellipse([6*k, 6*k, 58*k, 58*k], fill=255)
    from PIL import ImageChops
    mask = ImageChops.multiply(mask, circ)
    img.paste(Image.new('RGBA', (n, n), (0, 0, 0, 255)), (0, 0), mask)
    return img.resize((size, size), Image.LANCZOS)

def write_svgs():
    mark = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
<defs><clipPath id="c"><circle cx="32" cy="32" r="30"/></clipPath></defs>
<circle cx="32" cy="32" r="30" fill="#F3D5BD"/>
<path clip-path="url(#c)" fill="#8FB0D5" d="{WAVE_D}"/>
</svg>
'''
    open(os.path.join(ROOT, 'ui', 'logo-mark.svg'), 'w').write(mark)
    full = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<defs><clipPath id="c"><circle cx="512" cy="512" r="240"/></clipPath></defs>
<rect x="100" y="100" width="824" height="824" rx="185" fill="#232831"/>
<circle cx="512" cy="512" r="240" fill="#F3D5BD"/>
<path clip-path="url(#c)" fill="#8FB0D5" transform="translate(272 272) scale(7.5)" d="{WAVE_D}" />
</svg>
'''
    open(os.path.join(ROOT, 'ui', 'logo.svg'), 'w').write(full)

def main():
    os.makedirs(ICONS, exist_ok=True)
    write_svgs()
    big = app_icon(1024, 0.098)          # macOS: плитка с полями как в шаблоне Apple
    big.save(os.path.join(ICONS, 'icon.png'))
    flat = lambda s: app_icon(s, 0.03)   # Windows/Linux: плитка почти на весь размер
    flat(32).save(os.path.join(ICONS, '32x32.png'))
    flat(128).save(os.path.join(ICONS, '128x128.png'))
    flat(256).save(os.path.join(ICONS, '128x128@2x.png'))
    flat(256).save(os.path.join(ICONS, 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    tray_template().save(os.path.join(ICONS, 'tray-template.png'))
    # icns через iconutil (только macOS)
    if sys.platform == 'darwin' and shutil.which('iconutil'):
        iset = os.path.join(ICONS, 'lyde.iconset')
        os.makedirs(iset, exist_ok=True)
        for base in (16, 32, 128, 256, 512):
            app_icon(base, 0.098).save(os.path.join(iset, f'icon_{base}x{base}.png'))
            app_icon(base * 2, 0.098).save(os.path.join(iset, f'icon_{base}x{base}@2x.png'))
        subprocess.check_call(['iconutil', '-c', 'icns', iset, '-o', os.path.join(ICONS, 'icon.icns')])
        shutil.rmtree(iset)
    print('Иконки готовы:', ', '.join(sorted(os.listdir(ICONS))))

if __name__ == '__main__':
    main()
