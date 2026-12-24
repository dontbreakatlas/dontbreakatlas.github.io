# Makes the app icons from the game's own globe and Atlas: python3 tools/pictures.py
import re, base64, io, os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); P = open(R + '/game/pics.js').read()
pic = lambda n: Image.open(io.BytesIO(base64.b64decode(re.search(r'\b%s: "([^"]+)"' % n, P)[1]))).convert('RGBA')
globe, sun = pic('globe'), pic('beam')
def icon(size, part, name):
    N = 64; a = Image.new('RGBA', (N, N), (61, 32, 24, 255)); px = a.load()
    if part > .8:  # a gold frame, like the boxes in the game; left out where the phone cuts its own shape
        for i in range(N):
            for w, c in ((0, (18, 10, 18)), (1, (245, 203, 82)), (2, (176, 122, 38))):
                for x, y in ((i, w), (w, i), (i, N - 1 - w), (N - 1 - w, i)):
                    if w <= i < N - w: px[x, y] = c + (255,)
    g = round(N * part * .88); e = globe.resize((g, g), Image.LANCZOS); al = e.getchannel('A').point(lambda v: 255 if v > 127 else 0); e.putalpha(al)
    ring = Image.new('RGBA', (g + 2, g + 2), (0, 0, 0, 0)); dark = Image.new('RGBA', (g, g), (18, 10, 18, 255))
    for d in ((0, 1), (2, 1), (1, 0), (1, 2)): ring.paste(dark, d, al)
    o = (N - g) // 2; a.alpha_composite(ring, (o - 1, o - 1)); a.alpha_composite(e, (o, o))
    k = max(1, round(size / N)); a = a.resize((N * k, N * k), Image.NEAREST)
    a.resize((size, size), Image.NEAREST if a.width == size else Image.LANCZOS).convert('RGB').save(f'{R}/site/icons/{name}.png', optimize=True)
icon(32, 1, '32'); icon(180, .8, '180'); icon(192, 1, '192'); icon(512, 1, '512'); icon(512, .72, 'maskable')
