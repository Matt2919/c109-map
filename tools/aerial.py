#!/usr/bin/env python3
"""Lay the GSI aerial photo over the venue grid, to trace or check positions for the isometric map's outside view.

  aerial.py crop X0 Y0 X1 Y1 SCALE out.jpg   part of the photo in grid units, with a cross every 20 units
  aerial.py trees out.json                   dark green crowns as [x, y, size]; data/outdoor_trees.js was made from this

Needs Pillow and numpy. The photo is "Seamless photo" of the GSI Tiles (Geospatial Information Authority of Japan,
https://maps.gsi.go.jp/development/ichiran.html). Do not put the photo itself in the repository.
"""
import concurrent.futures, io, json, random, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw

ZOOM, X, Y = 18, range(232858, 232875), range(103264, 103279)
# Photo pixel -> grid: gx = A*px - B*py + C, gy = B*px + A*py + D. Fitted on the Conference Tower and the middle of
# East 1-3 and 4-6; those three are off by 3 to 7 units (3 to 6 m).
A, B, C, D = (-0.42874285, -0.2905815, 1106.05866903, 2088.11845329)


def photo():
    image = Image.new('RGB', (len(X) * 256, len(Y) * 256))

    def tile(at):
        url = 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/%d/%d/%d.jpg' % (ZOOM, *at)
        return at, urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read()

    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        for (x, y), data in pool.map(tile, [(x, y) for x in X for y in Y]):
            image.paste(Image.open(io.BytesIO(data)), ((x - X[0]) * 256, (y - Y[0]) * 256))
    return image


def on_grid(x0, y0, x1, y1, scale):
    n = A * A + B * B
    inverse = (A / scale / n, B / scale / n, (A * (x0 - C) + B * (y0 - D)) / n,
               -B / scale / n, A / scale / n, (-B * (x0 - C) + A * (y0 - D)) / n)
    return photo().transform((int((x1 - x0) * scale), int((y1 - y0) * scale)), Image.AFFINE, inverse, Image.BICUBIC)


def crop(x0, y0, x1, y1, scale, out):
    x0, y0, x1, y1, scale = map(float, (x0, y0, x1, y1, scale))
    image = on_grid(x0, y0, x1, y1, scale)
    draw = ImageDraw.Draw(image)
    for gx in range(int(-(-x0 // 20) * 20), int(x1) + 1, 20):
        draw.text(((gx - x0) * scale + 2, 4), str(gx), fill='red')
        for gy in range(int(-(-y0 // 20) * 20), int(y1) + 1, 20):
            px, py = (gx - x0) * scale, (gy - y0) * scale
            draw.line([(px - 3, py), (px + 3, py)], fill='red')
            draw.line([(px, py - 3), (px, py + 3)], fill='red')
            draw.text((3, py - 5), str(gy), fill='red')
    image.save(out, quality=90)


def trees(out, x0=-260, y0=20, x1=1140, y1=1110, scale=2, step=6.4):
    pixels = np.asarray(on_grid(x0, y0, x1, y1, scale)).astype(float)
    r, g, b = (pixels[..., i] for i in range(3))
    crown = (g - r > 2) & (g - b > 6) & ((r + g + b) / 3 < 118)
    random.seed(7)
    found, reach = [], int(2.6 * scale)
    for j in range(int((y1 - y0) / step)):
        for i in range(int((x1 - x0) / step)):
            x = x0 + (i + .5 + j % 2 * .5) * step + random.uniform(-1.2, 1.2)
            y = y0 + (j + .5) * step + random.uniform(-1.2, 1.2)
            px, py = int((x - x0) * scale), int((y - y0) * scale)
            if min(px, py) < reach or px >= pixels.shape[1] - reach or py >= pixels.shape[0] - reach:
                continue
            share = crown[py - reach:py + reach, px - reach:px + reach].mean()
            if share > .52:
                found.append([round(x), round(y), 1 if share < .75 else 2])
    json.dump(found, open(out, 'w'))
    print(len(found), 'trees. Take out those on halls and buildings before use.')


if __name__ == '__main__':
    {'crop': crop, 'trees': trees}[sys.argv[1]](*sys.argv[2:])
