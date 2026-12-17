"""Desenhos sintéticos do laboratório. Pillow, sem rede, sem gravar arquivos.

Para a prancha de fases: python3 gerar.py musgo árvores > exemplo.jpg
"""
import math
import random
import sys
import unicodedata
from io import BytesIO

from PIL import Image, ImageDraw

SIZES = {'board': (1344, 768), 'quadrinho': (1536, 672)}
COVERS = {'musgo': ('#e9eadb', '#526345'), 'argila': ('#f1e3d6', '#79583f'), 'ardosia': ('#e4e9ec', '#50656c')}
STUDIO = {
    'musgo': ('#f4efdf', '#d8dfcd', '#b0b7a0', '#859775', '#546f55', '#304e40', '#d9a151'),
    'argila': ('#f6e9db', '#e5c9b5', '#c9aea5', '#be947f', '#9e6959', '#643e39', '#db8c4c'),
    'ardosia': ('#f0ece2', '#c0d0d4', '#a8b6b9', '#879ca5', '#586e73', '#334e5a', '#d8a050'),
}
DENSITY = {'suave': 1, 'equilibrada': 3, 'marcante': 6}


def topic(subject):
    text = ''.join(c for c in unicodedata.normalize('NFD', subject.casefold()) if not unicodedata.combining(c))
    for name, terms in (
        ('lamp', ('luminaria', 'abajur', 'lampada')),
        ('trees', ('arvore', 'bosque', 'floresta')),
        ('plants', ('planta', 'folha', 'natureza', 'jardim')),
        ('city', ('predio', 'cidade', 'edificio', 'urbano')),
        ('house', ('casa', 'lar doce lar')),
        ('solar', ('sistema solar', 'planeta', 'orbita')),
    ):
        if any(term in text for term in terms):
            return name
    return 'books'


def cover(palette, topic_name, density):
    # Desenho central em coordenadas locais. Suavização só nas bordas da tinta.
    paper, ink = COVERS[palette]
    img = Image.new('RGB', SIZES['board'], paper)
    plate = Image.new('RGB', (1200, 684), paper)
    d = ImageDraw.Draw(plate)

    def xy(x, y):
        return round(600 + 3*x), round(342 + 3*y)

    def line(*points):
        d.line([xy(*pt) for pt in points], fill=ink, width=9, joint='curve')
        for x, y in (points[0], points[-1]):
            a, b = xy(x, y)
            d.ellipse((a-4, b-4, a+4, b+4), fill=ink)

    def oval(x, y, rx, ry):
        d.ellipse([xy(x-rx, y-ry), xy(x+rx, y+ry)], outline=ink, width=9)

    def hatch(x, y):
        for i in range(density):
            u = x + i*6
            line((u, y), (u+7, y-11))

    if topic_name == 'lamp':
        # Luminária articulada, base torneada e cúpula inclinada.
        oval(-45, 74, 71, 16)
        line((-116, 74), (-116, 84), (-100, 93), (-57, 100), (-7, 97), (21, 90), (26, 84), (26, 74))
        oval(-45, 71, 15, 6)
        line((-52, 66), (-93, -37))
        line((-39, 66), (-80, -40))
        oval(-90, -49, 13, 13)
        oval(-90, -49, 4, 4)
        line((-83, -60), (27, -97))
        line((-77, -48), (30, -85))
        oval(40, -92, 12, 12)
        line((44, -81), (54, -67), (63, -72), (52, -91))
        line((54, -67), (44, -52), (39, -28), (42, -1), (132, -35), (110, -59), (88, -71), (63, -72))
        line((42, -1), (58, 1), (91, -7), (118, -22), (132, -35))
        line((76, -3), (82, 5), (94, 6), (103, -2), (102, -12))
        hatch(52, -29)
    elif topic_name in ('trees', 'plants'):
        oval(0, 24, 58, 13)
        line((-58, 24), (-44, 88), (-25, 96), (0, 99), (25, 96), (44, 88), (58, 24))
        line((0, 24), (0, -68))
        for sign, y, span in [(-1, 9, 95), (1, -4, 98), (-1, -36, 68), (1, -57, 57)]:
            tip = (span*sign, y-44)
            line((0, y), (sign*24, y-23), (span*.55*sign, y-41), tip,
                 (span*.75*sign, y-17), (sign*38, y-9), (sign*24, y-12), (0, y))
            line((sign*16, y-12), (span*.78*sign, y-35))
        hatch(-31, 65)
    elif topic_name == 'city':
        for x, y, bottom in [(-107, -85, 70), (8, -48, 93)]:
            line((x, y), (x+63, y+15), (x+103, y), (x+40, y-15), (x, y),
                 (x, bottom), (x+63, bottom+15), (x+103, bottom), (x+103, y))
            line((x+63, bottom+15), (x+63, y+15))
            for dy in range(y+20, bottom-35, 25):
                for j in (0, 23):
                    line((x+12+j, dy+j/4), (x+25+j, dy+3+j/4),
                         (x+25+j, dy+14+j/4), (x+12+j, dy+11+j/4), (x+12+j, dy+j/4))
            hatch(x+10, bottom-2)
    elif topic_name == 'house':
        line((-148, -6), (-56, -94), (64, -66), (142, 15), (22, -10), (-56, -80), (-137, -4), (-148, -6))
        line((-56, -94), (22, -22), (142, 15))
        line((-126, -14), (-126, 61), (22, 96), (121, 61), (121, 11))
        line((22, -10), (22, 96))
        line((-46, 80), (-46, 9), (-9, 18), (-9, 88))
        oval(-18, 53, 3, 3)
        line((-104, 0), (-67, 9), (-67, 45), (-104, 36), (-104, 0))
        line((-86, 5), (-86, 40))
        line((53, 16), (91, 4), (91, 39), (53, 51), (53, 16))
        hatch(50, 70)
    else:
        # Caderno aberto, visto em três quartos.
        line((-167, 15), (-63, -65), (0, -50), (28, -26), (65, -39), (143, -23),
             (44, 63), (-27, 48), (-54, 64), (-85, 40), (-167, 15))
        line((28, -26), (-54, 64), (-54, 83))
        line((-167, 15), (-167, 32), (-87, 56), (-54, 83), (-26, 67), (44, 81), (143, -5), (143, -23))
        line((44, 81), (44, 63))
        for i in range(density):
            y = i*7
            line((-67-y, -41+y), (-14-y, -23+y))
            line((52-y, -17+y), (103-y, -8+y))
    img.paste(plate.resize((400, 228), Image.Resampling.LANCZOS), (472, 270))
    return img


def studio(palette, topic_name, density):
    w, h = SIZES['quadrinho']
    paper, haze, far, mid, near, ink, gold = STUDIO[palette]
    img = Image.new('RGB', (w, h), paper)
    d = ImageDraw.Draw(img, 'RGBA')
    rng = random.Random(71)
    spacing = 15-density*2
    if density == 1:
        ink, near = near, mid

    def disc(x, y, r, color):
        d.ellipse((x-r, y-r, x+r, y+r), fill=color)

    def cuts(x, y, width, height):
        for dx in range(0, width, spacing):
            d.line((x+dx, y, x+dx+height*.4, y-height), fill=paper+'99', width=2)

    if topic_name == 'solar':
        # Órbitas e discos sobrepostos, sem linha de chão.
        for r in (520, 409, 296, 178):
            d.ellipse((768-r, 336-r*.45, 768+r, 336+r*.45), outline=mid, width=2)
        disc(768, 336, 124, mid)
        for i in range(-105, 106, spacing):
            half = math.sqrt(120**2-i*i)
            d.line((768-half, 336+i, 768+half, 336+i), fill=near+'90', width=2)
        for x, y, r, color in [(345, 200, 35, far), (542, 423, 58, near), (878, 272, 17, gold),
                               (1064, 336, 77, ink), (1253, 420, 23, mid), (770, 520, 28, far)]:
            disc(x, y, r, color)
            d.arc((x-r+7, y-r+5, x+r-7, y+r-5), 40, 137, fill=paper+'88', width=3)
        d.ellipse((948, 309, 1180, 363), outline=gold, width=5)
    else:
        # Formas de papel recortado e camadas translúcidas.
        d.ellipse((263, 107, 1172, 565), fill=haze+'c0')
        d.ellipse((625, 142, 1304, 546), fill=far+'72')
        disc(1035, 135, 27, gold)
        for i, color in enumerate((far, mid, near)):
            pts = [(x, 434+i*46 + 24*math.sin(x/118+i) + rng.uniform(-3, 3)) for x in range(170+i*67, 1380-i*69, 8)]
            d.polygon(pts + [(1090, 556+i*15), (690, 577+i*14), (377, 535+i*13)], fill=color+'d4')
        if topic_name in ('city', 'house'):
            for x, y, width, bottom, color in [(412, 259, 131, 492, far), (926, 216, 122, 491, mid),
                                                (595, 140, 113, 476, near), (768, 84, 134, 512, ink),
                                                (509, 310, 119, 526, mid), (647, 245, 163, 565, ink),
                                                (897, 338, 156, 535, near)]:
                d.polygon([(x, y), (x+width, y+16), (x+width, bottom), (x, bottom-9)], fill=color)
                d.polygon([(x+width, y+16), (x+width+29, y), (x+width+29, bottom-14), (x+width, bottom)], fill=far)
                for yy in range(y+36, bottom-40, 36):
                    for xx in range(x+17, x+width-15, 26):
                        d.rectangle((xx, yy, xx+10, yy+16), fill=paper+'86')
                cuts(x+10, bottom-15, width-28, 19)
        elif topic_name == 'trees':
            for x, y, r, color in [(472, 330, 111, far), (1033, 299, 121, mid), (624, 248, 136, near),
                                    (881, 333, 119, near), (756, 216, 144, ink)]:
                base = 548 if x == 756 else 481
                d.polygon([(x-8, base), (x-2, y), (x+9, base)], fill=ink)
                for k in range(18):
                    a = k*math.tau/18
                    disc(x+math.cos(a)*r*.64, y+math.sin(a)*r*.72, r*rng.uniform(.32, .44), color+'e5')
                disc(x, y, r*.73, color)
                d.line([(x, y+r+3), (x, y-r*.57)], fill=paper+'a0', width=4)
                for i in range(6):
                    yy = y+i*r/6
                    d.line((x, yy, x+(-1)**i*r*.54, yy-r*.51), fill=paper+'ab', width=3)
                cuts(x-r*.68, y+r*.21, int(r*.39), 34)
        else:
            # Estudo botânico para natureza e temas sem desenho específico.
            for i, color in enumerate((mid, near, ink, near, mid)):
                x, y = 766+(i-2)*47, 578
                dx = (i-2)*99
                dy = -482+abs(i-2)*69
                d.line((x, y, x+dx, y+dy), fill=color, width=7)
                for j in range(1, 10):
                    u, v = x+dx*j/10, y+dy*j/10
                    length = (126-7*j)*(-1)**j
                    d.polygon([(u, v), (u+length*.5, v-60), (u+length, v-75),
                               (u+length*.7, v-24)], fill=color+'eb')
                    d.line((u, v, u+length*.83, v-59), fill=paper+'88', width=2)
        for x in range(403, 1089, spacing*2):
            y = 538+math.sin(x/86)*15
            d.line((x, y, x+22, y-4), fill=paper+'88', width=2)
    grain = Image.frombytes('L', (w//2, h//2), rng.randbytes(w*h//4)).resize((w, h))
    return Image.blend(img, grain.convert('RGB'), .048)


def render(kind, palette, intensity, subject):
    paint = cover if kind == 'board' else studio
    img = paint(palette, topic(subject), DENSITY[intensity])
    output = BytesIO()
    if kind == 'board':
        img.save(output, format='PNG')
        return 'image/png', output.getvalue()
    img.save(output, format='JPEG', quality=91)
    return 'image/jpeg', output.getvalue()


if __name__ == '__main__':
    sys.stdout.buffer.write(render('quadrinho', sys.argv[1], 'equilibrada', sys.argv[2])[1])
