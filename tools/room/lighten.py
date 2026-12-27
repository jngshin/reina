"""Makes models/reina-room.vrm.enc: her same model for the room page (?space=1), with smaller pictures.

The room page also holds the tracking engine, the camera and the recorder, so her pictures have to take less memory there.
Her face, eyes and hair keep their full size. Clothes, skin and shoes are halved, which is what the graphics chip shows
anyway once she is about two metres away, and pictures nothing uses are emptied.

    MODEL_KEY=<file with the key> python3 tools/room/lighten.py      (needs pillow, cryptography)
"""
import base64, io, json, os, struct
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from PIL import Image

here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models')
key = open(os.environ['MODEL_KEY']).read().strip()
key = base64.urlsafe_b64decode(key + '=' * (-len(key) % 4))
KEEP = ('_Face_', '_FaceMouth_', '_FaceBrow_', '_FaceEyeline_', '_Eye', 'HAIR')  # materials whose pictures stay as they are
FULL = ('wool_surface', 'kilt_surface')  # the weave, which is seen from close by


def halve(im):
    # colour and see-through part apart from each other, or clear areas would bleed dark edges into the cloth
    size = (im.width // 2, im.height // 2)
    return Image.merge(im.mode, [c.resize(size, Image.BOX) for c in im.split()])


def main():
    raw = open(os.path.join(here, 'reina.vrm.enc'), 'rb').read()
    v = AESGCM(key).decrypt(raw[:12], raw[12:], None)
    n = struct.unpack('<I', v[12:16])[0]
    doc, data = json.loads(v[20:20 + n]), v[28 + n:]

    used = {}
    def walk(o, name, where):
        if isinstance(o, dict):
            if isinstance(o.get('index'), int) and where.lower().endswith('texture'):
                used.setdefault(doc['textures'][o['index']]['source'], set()).add(name)
            for k, x in o.items(): walk(x, name, k)
        elif isinstance(o, list):
            for x in o: walk(x, name, where)
    for m in doc['materials']: walk(m, m['name'], '')

    views = [data[b.get('byteOffset', 0):b.get('byteOffset', 0) + b['byteLength']] for b in doc['bufferViews']]
    before = after = 0
    for i, img in enumerate(doc['images']):
        im = Image.open(io.BytesIO(views[img['bufferView']])); im.load()
        before += im.width * im.height * 4
        names = used.get(i, set())
        if not names: small = Image.new('RGB', (4, 4))
        elif max(im.size) < 1024 or img.get('name') in FULL or any(k in x for x in names for k in KEEP): after += im.width * im.height * 4; continue
        else: small = halve(im if im.mode in ('RGB', 'RGBA', 'L') else im.convert('RGBA'))
        after += small.width * small.height * 4
        out = io.BytesIO()
        if im.format == 'JPEG': small.save(out, 'JPEG', quality=93, subsampling=0)
        else: small.save(out, 'PNG'); img['mimeType'] = 'image/png'
        views[img['bufferView']] = out.getvalue()

    body = bytearray()
    for b, x in zip(doc['bufferViews'], views):
        body += b'\0' * (-len(body) % 4); b['byteOffset'], b['byteLength'] = len(body), len(x); body += x
    body += b'\0' * (-len(body) % 4); doc['buffers'][0]['byteLength'] = len(body)
    text = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode(); text += b' ' * (-len(text) % 4)
    glb = struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(body)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(body), b'BIN\0') + bytes(body)
    iv = os.urandom(12)
    open(os.path.join(here, 'reina-room.vrm.enc'), 'wb').write(iv + AESGCM(key).encrypt(iv, glb, None))
    print(f'file {len(v) / 1e6:.1f} -> {len(glb) / 1e6:.1f} MB, pictures in memory {before / 1e6:.0f} -> {after / 1e6:.0f} MB')


main()
