import path from 'node:path';
import { createRequire } from 'node:module';

export const MAX_UPLOAD = 2 * 1024 * 1024;

function loadSharp() {
    try {
        const load = createRequire(path.join(process.cwd(), 'noop.js'));
        const lib = load('sharp');
        lib.cache(false);
        lib.concurrency(1);
        return lib;
    } catch {
        return null;
    }
}

export async function readCapped(request, max = MAX_UPLOAD) {
    const declared = parseInt(request.headers.get('content-length') || '0', 10);
    if (declared > max) return null;
    if (!request.body) return Buffer.alloc(0);
    const reader = request.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > max) {
            await reader.cancel().catch(() => null);
            return null;
        }
        chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks);
}

export async function processAvatar(buf, sharpLib = loadSharp()) {
    if (!sharpLib) return { ok: false, reason: 'avatar_unavailable' };
    if (!buf || buf.length < 100 || buf.length > MAX_UPLOAD) return { ok: false, reason: 'avatar_size' };
    try {
        const image = sharpLib(buf, { failOn: 'error', limitInputPixels: 40000000 });
        const meta = await image.metadata();
        if (!['jpeg', 'png', 'webp', 'gif', 'avif', 'heif'].includes(meta.format)) return { ok: false, reason: 'avatar_type' };
        if (!meta.width || !meta.height || meta.width < 48 || meta.height < 48) return { ok: false, reason: 'avatar_small' };
        const out = await image.rotate().resize(256, 256, { fit: 'cover', position: 'attention' }).webp({ quality: 82, effort: 3 }).toBuffer();
        return { ok: true, buf: out };
    } catch {
        return { ok: false, reason: 'avatar_type' };
    }
}
