"""Rebuild faithful ITZ logo derivatives from the supplied kit; originals remain untouched."""
from pathlib import Path
from PIL import Image
import hashlib
import json
import shutil

workspace = Path(__file__).resolve().parents[1]
source = workspace / 'branding/source-kit/assets/logo'
output = workspace / 'public/brand/logo'
output.mkdir(parents=True, exist_ok=True)
master = Image.open(source / 'master-original.png').convert('RGBA')
original = Image.open(workspace / 'ITZ FABRICATIONS  FINAL.png').convert('RGBA')
if master.size != original.size or master.tobytes() != original.tobytes():
    raise SystemExit('The supplied master differs from the workspace original; review before rebuilding.')
manifest = []
for asset in sorted(source.glob('*.png')):
    target = output / asset.name
    shutil.copyfile(asset, target)
    image = Image.open(asset).convert('RGBA')
    derivative = target.with_suffix('.webp')
    image.save(derivative, 'WEBP', lossless=True, method=6)
    decoded = Image.open(derivative).convert('RGBA')
    if image.size != decoded.size or image.getchannel('A').tobytes() != decoded.getchannel('A').tobytes():
        raise SystemExit('Dimensions or transparency changed: ' + asset.name)
    if not all(a == b or a[3] == b[3] == 0 for a, b in zip(image.getdata(), decoded.getdata())):
        raise SystemExit('Visible pixels changed: ' + asset.name)
    manifest.append({'name': asset.stem, 'source': asset.relative_to(workspace).as_posix(),
                     'png': '/brand/logo/' + asset.name, 'webp': '/brand/logo/' + derivative.name,
                     'width': image.width, 'height': image.height,
                     'sha256': hashlib.sha256(asset.read_bytes()).hexdigest(),
                     'treatment': 'Original supplied pixels; lossless WebP derivative'})
payload = json.dumps(manifest, indent=2) + '\n'
for file in ['branding/asset-manifest.json', 'src/data/brand-assets.json', 'public/brand/asset-manifest.json']:
    (workspace / file).write_text(payload, encoding='utf-8')
print(f'Prepared {len(manifest)} faithful logo variants; dimensions, visible pixels and alpha verified.')
