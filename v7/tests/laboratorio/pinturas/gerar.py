"""Gera as FIXTURES sintéticas do provedor de teste das pinturas por IA.

Não são imagens do Gemini: são desenhos procedurais e determinísticos, no espírito das referências do produto
(planos chapados, hachuras, papel creme), usados só pelo laboratório e pelos testes. Requer Pillow.
Uso: python3 -I v7/tests/laboratorio/pinturas/gerar.py
"""
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
PALETTES = {
    'musgo': dict(paper='#f4efdf', sky='#d8dfcd', far='#b0b7a0', mid='#859775', near='#546f55', fore='#304e40', sun='#d9a151', ink='#586f5a'),
    'argila': dict(paper='#f6e9db', sky='#e5c9b5', far='#c9aea5', mid='#be947f', near='#9e6959', fore='#643e39', sun='#db8c4c', ink='#905f55'),
    'ardosia': dict(paper='#f0ece2', sky='#c0d0d4', far='#a8b6b9', mid='#879ca5', near='#586e73', fore='#334e5a', sun='#d8a050', ink='#586f7c'),
}
SIZES = {'board': (1344, 768), 'quadrinho': (1536, 672)}


def ridge(rng, w, base, amp, waves):
    phase = [rng.uniform(0, 6.28) for _ in waves]
    return [(x, base + sum(a * math.sin(x / l + p) for (a, l), p in zip(waves, phase)) * amp) for x in range(0, w + 8, 8)]


def hill(draw, pts, w, h, color):
    draw.polygon(pts + [(w, h), (0, h)], fill=color)


def hatch(draw, rng, pts, color, spacing, length, depth):
    for i in range(0, len(pts) - 1, spacing):
        x, y = pts[i]
        for k in range(depth):
            yy = y + 10 + k * 9
            draw.line([(x, yy), (x + length, yy + rng.uniform(-3, 3))], fill=color, width=2)


def paint(kind, palette, motif, seed):
    rng = random.Random(seed)
    w, h = SIZES[kind]
    p = PALETTES[palette]
    img = Image.new('RGB', (w, h), p['paper'])
    d = ImageDraw.Draw(img)
    for y in range(int(h * .45)):
        t = y / (h * .45)
        a, b = Image.new('RGB', (1, 1), p['sky']).getpixel((0, 0)), Image.new('RGB', (1, 1), p['paper']).getpixel((0, 0))
        d.line([(0, y), (w, y)], fill=tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3)))
    cx = w * .5
    d.ellipse([cx + w * .16 - 26, h * .2 - 26, cx + w * .16 + 26, h * .2 + 26], fill=p['sun'])
    layers = [(.42, 22, p['far']), (.55, 26, p['mid']), (.7, 30, p['near'])]
    if motif == 'formas':
        for i, (base, amp, color) in enumerate(layers):
            for j in range(3 + i):
                x = cx + (j - (2 + i) / 2) * w * .16 + rng.uniform(-30, 30)
                r = w * (.11 - i * .015)
                d.ellipse([x - r, h * base - r * .55, x + r, h * base + r * .55], fill=color)
        d.ellipse([cx - w * .2, h * .78, cx + w * .2, h * 1.05], fill=p['fore'])
    else:
        for base, amp, color in layers:
            pts = ridge(rng, w, h * base, amp, [(1, 120), (.6, 47), (.25, 19)])
            hill(d, pts, w, h, color)
            hatch(d, rng, pts, p['ink'], 9, 22, 3)
        if motif == 'paisagem':
            path = [(cx + math.sin(t / 9) * 60 * (t / 30) + (t - 30) * 4, h * .55 + t * 11) for t in range(30)]
            d.line(path, fill=p['paper'], width=14, joint='curve')
        fore = ridge(rng, w, h * .88, 18, [(1, 90), (.5, 31)])
        hill(d, fore, w, h, p['fore'])
    if motif == 'botanico':
        for k in range(7):
            x0, y0 = cx + (k - 3) * w * .045, h * .92
            top = h * (.28 + .05 * abs(k - 3))
            d.line([(x0, y0), (x0 + rng.uniform(-30, 30), top)], fill=p['fore'], width=4)
            for s in range(6):
                yy = y0 - (y0 - top) * (s + 1) / 7
                span = 34 - s * 4
                d.ellipse([x0 - span, yy - 7, x0, yy + 5], fill=p['near'])
                d.ellipse([x0, yy - 5, x0 + span, yy + 7], fill=p['mid'])
    grain = Image.effect_noise((w // 2, h // 2), 18).resize((w, h)).filter(ImageFilter.GaussianBlur(.6))
    img = Image.blend(img, Image.merge('RGB', [grain] * 3).point(lambda v: 200 + v // 5), .08)
    return img


def main():
    out = HERE / 'fixtures'
    out.mkdir(exist_ok=True)
    seed = 0
    for kind in SIZES:
        for palette in PALETTES:
            for motif in ('botanico', 'paisagem', 'formas'):
                seed += 1
                paint(kind, palette, motif, seed).save(out / f'{kind}-{palette}-{motif}.jpg', quality=72, optimize=True, progressive=False)


if __name__ == '__main__':
    main()
