import connect from '@/lib/db';
import User from '@/models/User';

export const dynamic = 'force-dynamic';

const missing = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'public, max-age=60' } });

export async function GET(request, { params }) {
    const { username } = await params;
    const name = String(username || '').toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(name) || !(await connect())) return missing();
    const doc = await User.findOne({ username: name, banned: { $ne: true } }).select('+avatar avatarVersion').catch(() => null);
    if (!doc || !doc.avatar || !doc.avatar.length) return missing();
    const asked = new URL(request.url).searchParams.get('v');
    const fresh = asked && String(asked) === String(doc.avatarVersion || '');
    return new Response(Buffer.from(doc.avatar), {
        headers: {
            'Content-Type': 'image/webp',
            'Cache-Control': fresh ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; sandbox"
        }
    });
}
