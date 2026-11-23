"""Inspect downloaded PNG/ZIP evidence (requires Pillow + NumPy, not app dependencies)."""
import hashlib
import io
import json
from pathlib import Path
import sys
import zipfile

import numpy as np
from PIL import Image, ImageDraw

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'experiments/out/member-b-final-20261116')
checks = []


def record(name, ok, evidence):
    checks.append({'id': name, 'status': 'PASS' if ok else 'FAIL', 'evidence': evidence})
    print(checks[-1]['status'], name)


arrays = {}
files = []
for channel in ['beauty', 'depth', 'normal', 'edge']:
    filename = root / (channel + '.png')
    with Image.open(filename) as image:
        ok = image.format == 'PNG' and image.size == (1024, 1024) and image.mode in ('RGB', 'RGBA')
        pixels = np.array(image.convert('RGB'))
        arrays[channel] = pixels
        files.append({'file': filename.name, 'format': image.format, 'size': image.size,
                      'mode': image.mode, 'sha256': hashlib.sha256(filename.read_bytes()).hexdigest()})
        record('PNG-' + channel, ok and pixels.max() > pixels.min(), files[-1])

depth = arrays['depth']
record('DEPTH-grayscale', bool(np.array_equal(depth[:, :, 0], depth[:, :, 1])
                             and np.array_equal(depth[:, :, 1], depth[:, :, 2])),
       {'range': [int(depth.min()), int(depth.max())]})
probes = json.loads((root / 'depth-probes.json').read_text())
probe_image = np.array(Image.open(root / 'depth-linear-probes.png').convert('RGB'))
values = [int(probe_image[p['y'], p['x'], 0]) for p in probes]
record('DEPTH-near-white-far-black-linear', values[0] > values[1] > values[2]
       and abs((values[0] - values[1]) - (values[1] - values[2])) <= 2,
       {'frontFaceDistances': [p['depth'] for p in probes], 'grayValues': values,
        'equalStepResidualGrayLevels': abs(values[0] - 2 * values[1] + values[2])})

boxes = {}
masks = {}
for channel in ['beauty', 'depth', 'normal', 'edge']:
    pixels = np.array(Image.open(root / ('alignment-' + channel + '.png')).convert('RGB'))
    mask = np.max(np.abs(pixels.astype(int) - pixels[0, 0].astype(int)), axis=2) > 8
    yy, xx = np.where(mask)
    boxes[channel] = [int(xx.min()), int(yy.min()), int(xx.max()) + 1, int(yy.max()) + 1]
    masks[channel] = mask
    if channel == 'normal':
        norms = np.linalg.norm(pixels[mask].astype(float) / 127.5 - 1, axis=1)
        record('NORMAL-quantized-unit-vectors', bool(np.max(np.abs(norms - 1)) < 0.02),
               {'lengthRange': [float(norms.min()), float(norms.max())],
                'note': 'Checks quantization/encoding only; does not prove NormalBAE axis compatibility.'})

expected = json.loads((root / 'alignment-projection.json').read_text())['expectedBoundingBox']
target = np.array([expected[k] for k in ['x0', 'y0', 'x1', 'y1']])
ious = {}
for channel in ['beauty', 'normal']:
    ious[channel + '-depth'] = float(np.count_nonzero(masks[channel] & masks['depth'])
                                     / np.count_nonzero(masks[channel] | masks['depth']))
record('ALIGNMENT-isolated-cube-pixel-coordinates',
       all(np.max(np.abs(np.array(box) - target)) <= 2 for box in boxes.values())
       and all(iou > 0.99 for iou in ious.values()),
       {'expected': expected, 'observedBoundingBoxes': boxes, 'silhouetteIoU': ious,
        'tolerancePixels': 2, 'note': 'Edge operator expands contour by one pixel; no rescaling or registration applied.'})

with zipfile.ZipFile(root / 'four-channel-sequence.zip') as archive:
    names = archive.namelist()
    bad_member = archive.testzip()
    channel_counts = {}
    dimensions_ok = True
    for channel in ['beauty', 'depth', 'normal', 'edge']:
        members = [n for n in names if n.startswith(channel + '/') and n.endswith('.png')]
        channel_counts[channel] = len(members)
        for member in members:
            with Image.open(io.BytesIO(archive.read(member))) as image:
                dimensions_ok &= image.format == 'PNG' and image.size == (1024, 1024)
    record('ZIP-CRC-dimensions-and-four-channel-frames', bad_member is None and dimensions_ok
           and all(count == 6 for count in channel_counts.values()),
           {'badMember': bad_member, 'channelFrameCounts': channel_counts, 'totalEntries': len(names)})

sheet = Image.new('RGB', (1024, 1080), '#eeeeee')
draw = ImageDraw.Draw(sheet)
for i, channel in enumerate(['beauty', 'depth', 'normal', 'edge']):
    x, y = (i % 2) * 512, (i // 2) * 540
    draw.text((x + 12, y + 8), channel + ' | original: 1024 x 1024', fill='black')
    sheet.paste(Image.open(root / (channel + '.png')).convert('RGB').resize((512, 512)), (x, y + 28))
sheet.save(root / 'four-channel-contact.png')
summary = {'checks': checks, 'files': files, 'fixtureBounds': boxes}
(root / 'image-results.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
if any(c['status'] == 'FAIL' for c in checks):
    raise SystemExit(1)
