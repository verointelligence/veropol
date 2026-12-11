import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';

const MAX_BYTES = 8 * 1024 * 1024;
const CACHE_LIMIT = 80 * 1024 * 1024;
const FAIL_TTL = 3 * 60 * 1000;
const WIDTHS = [320, 480, 640, 960, 1280];
const DEFAULT_WIDTH = 960;
const PARALLEL = 3;
const UA = 'Mozilla/5.0 (compatible; VEROBot/1.0; +https://veropol.onrender.com; veropol@proton.me)';
const STATE = Symbol.for('vero.img.service');

export function pickWidth(raw) {
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n)) return DEFAULT_WIDTH;
    return WIDTHS.reduce((best, w) => (Math.abs(w - n) < Math.abs(best - n) ? w : best), WIDTHS[0]);
}

export function privateAddress(ip) {
    if (net.isIPv4(ip)) {
        const p = ip.split('.').map(Number);
        return p[0] === 10 || p[0] === 127 || p[0] === 0 || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127);
    }
    const v = ip.toLowerCase();
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:');
}

export function sniff(buf) {
    if (!buf || buf.length < 12) return '';
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
    if (buf[0] === 0x89 && buf.toString('latin1', 1, 4) === 'PNG') return 'image/png';
    if (buf.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
    if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
    if (buf.toString('latin1', 4, 8) === 'ftyp' && /avif|avis/.test(buf.toString('latin1', 8, 12))) return 'image/avif';
    return '';
}

let sharpCache;

async function defaultSharp() {
    if (sharpCache !== undefined) return sharpCache;
    try {
        const load = createRequire(path.join(process.cwd(), 'noop.js'));
        const lib = load('sharp');
        lib.cache(false);
        lib.concurrency(1);
        sharpCache = lib;
    } catch {
        sharpCache = null;
    }
    return sharpCache;
}

export function createImageService({ fetchImpl = fetch, lookup = host => dns.lookup(host, { all: true }), loadSharp = defaultSharp } = {}) {
    const store = { map: new Map(), bytes: 0 };
    const inflight = new Map();
    const waiting = [];
    let active = 0;

    async function acquire() {
        if (active < PARALLEL) {
            active += 1;
            return;
        }
        await new Promise(resolve => waiting.push(resolve));
    }

    function release() {
        const next = waiting.shift();
        if (next) next();
        else active -= 1;
    }

    async function safeHost(hostname) {
        const list = await lookup(hostname);
        return list.length > 0 && list.every(a => !privateAddress(a.address));
    }

    async function pull(u, hops) {
        const url = new URL(u);
        if (!/^https?:$/.test(url.protocol) || !(await safeHost(url.hostname))) throw new Error('blocked');
        const response = await fetchImpl(u, {
            headers: { 'User-Agent': UA, Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8', Referer: url.origin + '/' },
            redirect: 'manual',
            signal: AbortSignal.timeout(15000)
        });
        const location = response.headers && typeof response.headers.get === 'function' ? response.headers.get('location') : '';
        if (response.status >= 300 && response.status < 400 && location && hops < 3) {
            return pull(new URL(location, u).toString(), hops + 1);
        }
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const len = parseInt(response.headers.get('content-length') || '0', 10);
        if (len > MAX_BYTES) throw new Error('big');
        const buf = Buffer.from(await response.arrayBuffer());
        if (buf.length < 200 || buf.length > MAX_BYTES) throw new Error('size');
        const type = sniff(buf);
        if (!type) throw new Error('type');
        return { buf, type };
    }

    async function shrink(buf, type, width) {
        if (type === 'image/gif') return { buf, type };
        const sharp = await loadSharp();
        if (!sharp) return { buf, type };
        try {
            const out = await sharp(buf, { failOn: 'none', limitInputPixels: 60000000 })
                .rotate()
                .resize({ width, withoutEnlargement: true })
                .webp({ quality: 74, effort: 3 })
                .toBuffer();
            return out.length < buf.length ? { buf: out, type: 'image/webp' } : { buf, type };
        } catch {
            return { buf, type };
        }
    }

    function remember(key, value, size) {
        store.map.delete(key);
        store.map.set(key, value);
        store.bytes += size;
        while (store.bytes > CACHE_LIMIT && store.map.size) {
            const oldest = store.map.keys().next().value;
            const v = store.map.get(oldest);
            store.bytes -= v && v.buf ? v.buf.length : 0;
            store.map.delete(oldest);
        }
    }

    async function serve(u, width) {
        const key = u + '|' + width;
        let hit = store.map.get(key);
        if (hit && hit.fail) {
            if (hit.exp > Date.now()) return { ok: false };
            store.map.delete(key);
            hit = null;
        }
        if (hit) {
            store.map.delete(key);
            store.map.set(key, hit);
            return { ok: true, buf: hit.buf, type: hit.type };
        }
        if (inflight.has(key)) return inflight.get(key);
        const job = (async () => {
            await acquire();
            try {
                const got = await pull(u, 0);
                const out = await shrink(got.buf, got.type, width);
                remember(key, out, out.buf.length);
                return { ok: true, buf: out.buf, type: out.type };
            } catch {
                remember(key, { fail: true, exp: Date.now() + FAIL_TTL }, 0);
                return { ok: false };
            } finally {
                release();
                inflight.delete(key);
            }
        })();
        inflight.set(key, job);
        return job;
    }

    return { serve };
}

export function getImageService() {
    if (!globalThis[STATE]) globalThis[STATE] = createImageService();
    return globalThis[STATE];
}
