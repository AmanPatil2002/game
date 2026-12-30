#!/usr/bin/env python3
"""
Post-process the 2K master texture set:
  textures/          -> textures-mobile/   (1024px downscales for phones)
  textures/          -> textures-glb/      (temporary: JPG base/emissive for GLB size, PNG normal/ORM)
  packs ORM textures (R=AO, G=roughness, B=metallic) per glTF metallicRoughness convention.
"""
import os, glob
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'textures')
MOBILE = os.path.join(ROOT, 'textures-mobile')
GLB = os.path.join(ROOT, 'textures-glb')
MATERIALS = ['paint', 'carbon', 'aluminum', 'rubber', 'tread', 'brake',
             'leather', 'grille', 'ledHead', 'ledTail', 'display']

def pack_orm(mat, src_dir, dst_dir, target=None):
    ao = Image.open(os.path.join(src_dir, f'{mat}_ao.png')).convert('L')
    rgh = Image.open(os.path.join(src_dir, f'{mat}_roughness.png')).convert('L')
    met = Image.open(os.path.join(src_dir, f'{mat}_metallic.png')).convert('L')
    if rgh.size != ao.size: rgh = rgh.resize(ao.size)
    if met.size != ao.size: met = met.resize(ao.size)
    if target and ao.width != target:
        ao = ao.resize((target, target * ao.height // ao.width), Image.LANCZOS)
        rgh = rgh.resize(ao.size, Image.LANCZOS); met = met.resize(ao.size, Image.LANCZOS)
    orm = Image.merge('RGB', (ao, rgh, met))
    orm.save(os.path.join(dst_dir, f'{mat}_orm.png'), optimize=True)

def main():
    os.makedirs(MOBILE, exist_ok=True)
    os.makedirs(GLB, exist_ok=True)
    for path in sorted(glob.glob(os.path.join(SRC, '*.png'))):
        name = os.path.basename(path)
        img = Image.open(path)
        # mobile 1024
        if img.width > 1024:
            h = img.height * 1024 // img.width
            img.resize((1024, h), Image.LANCZOS).save(os.path.join(MOBILE, name), optimize=True)
        else:
            img.save(os.path.join(MOBILE, name), optimize=True)
        # glb temp: jpg for photographic base/emissive, png otherwise.
        # Hero paint/carbon keep 2K normals; other normals are 1K in the GLB to stay optimized.
        mat_prefix = name.split('_')[0]
        hero = mat_prefix in ('paint', 'carbon')
        if '_baseColor' in name or '_emissive' in name:
            img.convert('RGB').save(os.path.join(GLB, name[:-4] + '.jpg'), quality=90, optimize=True)
        elif '_normal' in name and not hero and img.width > 1024:
            img.resize((1024, img.height * 1024 // img.width), Image.LANCZOS).save(
                os.path.join(GLB, name), optimize=True)
        else:
            img.save(os.path.join(GLB, name), optimize=True)
    for mat in MATERIALS:
        pack_orm(mat, SRC, GLB, target=None if mat in ('paint', 'carbon') else 1024)
    # mobile ORM from mobile maps
    for mat in MATERIALS:
        pack_orm(mat, MOBILE, MOBILE)
    print('mobile:', len(glob.glob(MOBILE + '/*.png')), 'files')
    print('glb-temp:', len(glob.glob(GLB + '/*')), 'files')

if __name__ == '__main__':
    main()
