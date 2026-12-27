# The museum pictures of the examples: img/musee/*.webp, made from the Metropolitan Museum's open pictures (public domain, CC0).
#   python3 tools/musee.py PICTURES_DIR [name...]      (Pillow and numpy)
# PICTURES_DIR holds the originals as ID-N.jpg; a missing one is taken from the museum's public bucket. js/musee.js says what each is.
import sys, os, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img', 'musee')
BUCKET = 'https://storage.googleapis.com/gcs-public-data--met/%s/%s.jpg'

def original(src, d):
    f = os.path.join(d, src + '.jpg')
    if not os.path.exists(f): urllib.request.urlretrieve(BUCKET % tuple(src.split('-')), f)
    return Image.open(f).convert('RGB')
def cut(im, x0, y0, x1, y1, w=None, h=None):
    W, H = im.size; c = im.crop((round(x0 * W), round(y0 * H), round(x1 * W), round(y1 * H)))
    if w: c = c.resize((w, h or round(w * c.height / c.width)), Image.LANCZOS)
    return c
def grey(im): return np.asarray(im.convert('L'), np.float32) / 255
def soft(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def levels(l, lo, hi, g=1.0): return np.clip((l - lo) / (hi - lo), 0, 1) ** g
WARM = np.array([239, 231, 224], np.float32) / 255 # the ink of the site
def tinted(l, a=None):
    rgb = np.clip(l, 0, 1)[..., None] * WARM; b = (rgb * 255 + .5).astype(np.uint8)
    if a is None: return Image.fromarray(b)
    return Image.fromarray(np.dstack([b, (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)]))
def polygon(size, pts, blur):
    m = Image.new('L', size, 0); ImageDraw.Draw(m).polygon([(x * size[0], y * size[1]) for x, y in pts], fill=255)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255
def save(im, name, q=76, aq=80): os.makedirs(HERE, exist_ok=True); f = os.path.join(HERE, name + '.webp'); im.save(f, quality=q, method=6, alpha_quality=aq); print(name, im.size, im.mode, os.path.getsize(f) // 1024, 'KB')

# the skeleton, its shroud and its ribbon out of the niche: the wall goes with a polygon, the dark of the niche by how dark it is around
SKELETON = [(.095, .44), (.093, .40), (.1, .345), (.108, .305), (.123, .262), (.15, .222), (.17, .2), (.19, .183), (.215, .163), (.245, .143), (.285, .124), (.33, .112), (.4, .104), (.5, .1), (.6, .1), (.66, .108), (.7, .12), (.745, .138), (.77, .152), (.8, .168), (.83, .19), (.846, .225), (.85, .27),
            (.857, .36), (.852, .45), (.856, .52), (.868, .6), (.876, .66), (.884, .72), (.9, .735), (.905, .76), (.913, .79), (.908, .812), (.89, .82), (.8, .825), (.785, .835), (.765, .865), (.735, .892), (.7, .908), (.68, .92), (.62, .915), (.57, .905), (.55, .92), (.52, .924), (.49, .912), (.45, .885),
            (.42, .862), (.38, .866), (.35, .85), (.335, .832), (.315, .845), (.285, .862), (.262, .853), (.252, .83), (.25, .775), (.24, .768), (.215, .766), (.196, .757), (.188, .735), (.165, .738), (.14, .725), (.11, .705), (.103, .67), (.106, .635), (.13, .605), (.112, .585), (.104, .55), (.1, .5)]
def squelette(d):
    im = cut(original('367226-0', d), .08, .085, .935, .94, 1500); W, H = im.size; l = grey(im); place = lambda pts: [((x - .08) / .855, (y - .085) / .855) for x, y in pts]
    m = polygon((W, H), place(SKELETON), 4); m *= 1 - polygon((W, H), place([(.25, .375), (.41, .372), (.41, .44), (.25, .44)]), 4) # some strokes of the wall behind it
    n = l * m + .2 * (1 - m); a = m * step(.355, .47, np.maximum(soft(n, 6.6), soft(n, 2.2) * .93)); save(tinted(levels(l, .2, .68, .95) * (a > .01), a), 'squelette', 66, 45)

# an X-ray: what the rays went through is what one sees through
def grenouille(d, name, box, w, around):
    im = cut(original('660050-0', d), *box, w); W, H = im.size; l = grey(im); l = soft(l, .8); a = levels(soft(l, 1.1), .232, .4, .85) * polygon((W, H), [((x - box[0]) / (box[2] - box[0]), (y - box[1]) / (box[3] - box[1])) for x, y in around], 6); a[a < .035] = 0
    save(tinted(np.clip(levels(l, .235, .8, .8) / np.maximum(a, .25), 0, 1) * (a > 0), a), name, 66, 30)
BACK = [(.488, .43), (.55, .34), (.57, .215), (.74, .215), (.78, .36), (.86, .46), (.86, .84), (.51, .84), (.545, .55), (.52, .49), (.488, .48)]
BELLY = [(.1, .175), (.505, .175), (.5, .4), (.488, .6), (.505, .66), (.505, .72), (.4, .77), (.2, .77), (.12, .7)]

# four of the Great Eastern's chains side by side: two on the left of the photograph, two on its right, joined in the dark between them
def chaines(d):
    im = original('283083-0', d); W, H = im.size; y0, y1 = .05, .61; h = round((y1 - y0) * H)
    left, right = (im.crop((round(x0 * W), round(y0 * H), round(x1 * W), round(y0 * H) + h)) for x0, x1 in ((.052, .318), (.707, .955)))
    j = 40; w = left.width + right.width - j; wall = Image.new('L', (w, h)); wall.paste(left.convert('L'), (0, 0)); ramp = Image.new('L', right.size, 255); p = ramp.load()
    for x in range(j):
        for y in range(h): p[x, y] = round(255 * x / j)
    wall.paste(right.convert('L'), (left.width - j, 0), ramp); wall = wall.resize((1600, round(h * 1600 / w)), Image.LANCZOS); l = np.asarray(wall, np.float32) / 255
    far = soft(l, 90); l = l / (far + .22) * .56
    l *= 1 - .9 * polygon((l.shape[1], l.shape[0]), [(.497, .655), (.52, .66), (.548, .705), (.545, .757), (.52, .74), (.505, .7)], 9) # a bit of the engineer's sleeve
    save(tinted(levels(l, .13, .8, 1.1)), 'chaines', 72); return wall

# the brooch out of its grey background
BROOCH = [(.495, .3705), (.53, .374), (.56, .385), (.585, .4), (.605, .42), (.62, .44), (.632, .463), (.64, .49), (.6425, .515), (.6405, .54), (.634, .565), (.622, .59), (.605, .613), (.585, .632), (.56, .646), (.53, .657), (.495, .66), (.46, .656), (.43, .645), (.405, .628), (.383, .605), (.365, .578), (.3525, .548), (.346, .518), (.3475, .49), (.3535, .465), (.363, .44), (.377, .418), (.396, .4), (.42, .3845), (.455, .374)]
def regard(d):
    box = (.34, .366, .648, .664); im = cut(original('16606-0', d), *box, 1100); W, H = im.size; m = polygon((W, H), [((x - box[0]) / (box[2] - box[0]), (y - box[1]) / (box[3] - box[1])) for x, y in BROOCH], 7); m = step(.42, .62, m)
    save(Image.fromarray(np.dstack([np.asarray(im) * (m[..., None] > 0), (m * 255).astype(np.uint8)])), 'regard', 74, 60)

def plain(name, src, box, w, h, q=74, f=None):
    def run(d):
        im = cut(original(src, d), *box, w, h); save(f(im) if f else im, name, q)
    return run

ALL = {
    'squelette': squelette, 'chaines': chaines,
    'grenouille': lambda d: grenouille(d, 'grenouille', (.485, .205, .865, .85), 720, BACK), 'grenouille-2': lambda d: grenouille(d, 'grenouille-2', (.09, .17, .51, .775), 800, BELLY),
    'danse': plain('danse', '334871-0', (.035, .03, .965, .409), 1600, 900, 70), 'tolede': plain('tolede', '436575-0', (.02, .03, .98, .508), 1600, 900, 72), 'madeleine': plain('madeleine', '436839-0', (.02, .035, .98, .414), 1600, 900, 74),
    'parade': plain('parade', '437654-0', (.012, .06, .988, .8811), 1600, 900, 66), 'regard': regard,
}
if __name__ == '__main__':
    for n in sys.argv[2:] or ALL: ALL[n](sys.argv[1])
