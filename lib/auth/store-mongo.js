import connect from '@/lib/db';
import User from '@/models/User';
import Session from '@/models/Session';
import AuthCode from '@/models/AuthCode';
import Article from '@/models/Article';

function toUser(doc) {
    if (!doc) return null;
    return {
        id: String(doc._id),
        email: doc.email,
        emailDisplay: doc.emailDisplay,
        username: doc.username,
        displayName: doc.displayName,
        bio: doc.bio || '',
        birthDate: doc.birthDate,
        badges: doc.badges || [],
        badgeDates: doc.badgeDates || {},
        banned: Boolean(doc.banned),
        private: Boolean(doc.private),
        createdAt: doc.createdAt,
        usernameChangedAt: doc.usernameChangedAt || null,
        avatarVersion: doc.avatarVersion || 0
    };
}

function duplicateReason(error) {
    if (!error || error.code !== 11000) return null;
    const keys = Object.keys(error.keyPattern || error.keyValue || {});
    return keys.includes('username') ? 'duplicate_username' : 'duplicate_email';
}

async function ready() {
    if (!(await connect())) throw new Error('database unavailable');
}

const LEGACY_EMAIL_FIELDS = ['email', 'emailDisplay', 'emailLower', 'emailCanonical', 'canonicalEmail', 'emailAddress', 'mail', 'Email', 'userEmail'];
const LEGACY_NAME_FIELDS = ['username', 'userName', 'handle', 'login', 'nick', 'nickname'];
const LEGACY_DISPLAY_FIELDS = ['displayName', 'display_name', 'name', 'fullName', 'fullname'];

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function firstString(doc, fields) {
    for (const field of fields) {
        const value = doc[field];
        if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return '';
}

function legacyUsername(raw, fallback) {
    const clean = value => String(value || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '').slice(0, 20);
    let name = clean(raw);
    if (name.length < 3) name = clean(fallback);
    if (name.length < 3) name = 'member_' + Math.floor(1000 + Math.random() * 9000);
    return /^[a-z]/.test(name) ? name : ('u' + name).slice(0, 20);
}

function staleIndexName(error) {
    if (!error || error.code !== 11000) return '';
    const keys = Object.keys(error.keyPattern || {});
    if (!keys.length || keys.every(k => k === 'email' || k === 'username' || k === '_id')) return '';
    const found = /index: (\S+) dup key/.exec(String(error.message || ''));
    const name = found ? found[1] : keys.map(k => k + '_1').join('_');
    return name === '_id_' || name === 'email_1' || name === 'username_1' ? '' : name;
}

async function adoptLegacyUser(canonical) {
    const pattern = new RegExp('^' + escapeRegex(canonical) + '$', 'i');
    const doc = await User.collection.findOne({ $or: LEGACY_EMAIL_FIELDS.map(field => ({ [field]: pattern })) });
    if (!doc) return null;
    const matched = LEGACY_EMAIL_FIELDS.find(f => typeof doc[f] === 'string' && pattern.test(doc[f]));
    const patch = {};
    if (doc.email !== canonical) patch.email = canonical;
    if (typeof doc.emailDisplay !== 'string' || !doc.emailDisplay) patch.emailDisplay = String(doc[matched] || canonical).toLowerCase();
    let username = typeof doc.username === 'string' ? doc.username : '';
    if (username && username !== username.toLowerCase()) {
        username = username.toLowerCase();
        patch.username = username;
    }
    if (!username) {
        username = legacyUsername(firstString(doc, LEGACY_NAME_FIELDS), canonical.split('@')[0]);
        patch.username = username;
    }
    if (typeof doc.displayName !== 'string' || !doc.displayName) patch.displayName = (firstString(doc, LEGACY_DISPLAY_FIELDS) || username).slice(0, 40);
    if (typeof doc.bio !== 'string') patch.bio = '';
    if (!Array.isArray(doc.badges)) patch.badges = ['email_verified'];
    if (typeof doc.banned !== 'boolean') patch.banned = false;
    if (!doc.createdAt) patch.createdAt = doc._id && typeof doc._id.getTimestamp === 'function' ? doc._id.getTimestamp() : new Date();
    if (!Object.keys(patch).length) return doc;
    try {
        await User.collection.updateOne({ _id: doc._id }, { $set: patch });
    } catch (error) {
        console.error('[auth] legacy account update failed', String(error && error.message ? error.message : error).slice(0, 160));
        return doc;
    }
    console.error('[auth] adopted legacy account, fields: ' + Object.keys(patch).join(','));
    return (await User.findById(doc._id).lean()) || doc;
}

export function createMongoStore() {
    return {
        async findUserByEmail(email) {
            await ready();
            const direct = await User.findOne({ email: String(email) }).lean();
            const broken = direct && (typeof direct.username !== 'string' || direct.username !== direct.username.toLowerCase() || !direct.displayName);
            return toUser(direct && !broken ? direct : (await adoptLegacyUser(String(email))) || direct);
        },
        async findUserByUsername(username) {
            await ready();
            return toUser(await User.findOne({ username: String(username) }).lean());
        },
        async findUserById(id) {
            await ready();
            if (!/^[a-f0-9]{24}$/.test(String(id))) return null;
            return toUser(await User.findById(String(id)).lean());
        },
        async createUser(data) {
            await ready();
            for (let attempt = 0; attempt < 2; attempt++) {
                try {
                    const doc = await User.create(data);
                    return { ok: true, user: toUser(doc.toObject()) };
                } catch (error) {
                    const stale = staleIndexName(error);
                    if (stale && attempt === 0) {
                        console.error('[auth] dropping stale users index ' + stale);
                        await User.collection.dropIndex(stale).catch(() => null);
                        continue;
                    }
                    const reason = duplicateReason(error);
                    if (reason) return { ok: false, reason };
                    throw error;
                }
            }
            return { ok: false, reason: 'duplicate_email' };
        },
        async updateUser(id, patch) {
            await ready();
            try {
                const doc = await User.findByIdAndUpdate(String(id), { $set: patch }, { new: true, runValidators: true }).lean();
                return doc ? { ok: true, user: toUser(doc) } : { ok: false, reason: 'missing' };
            } catch (error) {
                const reason = duplicateReason(error);
                if (reason) return { ok: false, reason };
                throw error;
            }
        },
        async getCode(key) {
            await ready();
            const doc = await AuthCode.findOne({ key: String(key) }).lean();
            if (!doc) return null;
            return { purpose: doc.purpose, codeHash: doc.codeHash || null, expiresAt: doc.expiresAt, attempts: doc.attempts, sentAt: doc.sentAt, sendTimes: doc.sendTimes || [] };
        },
        async setCode(key, record) {
            await ready();
            if (!record) {
                await AuthCode.deleteOne({ key: String(key) });
                return;
            }
            await AuthCode.updateOne({ key: String(key) }, { $set: { ...record, updatedAt: new Date() } }, { upsert: true });
        },
        async adoptOrphanArticles(userId) {
            await ready();
            const authorIds = await Article.distinct('authorId');
            if (!authorIds.length) return 0;
            const valid = authorIds.filter(id => /^[a-f0-9]{24}$/.test(String(id)));
            const existing = valid.length ? await User.find({ _id: { $in: valid } }).select('_id').lean() : [];
            const alive = new Set(existing.map(u => String(u._id)));
            alive.add(String(userId));
            const orphans = authorIds.filter(id => !alive.has(String(id)));
            if (orphans.length !== 1) {
                if (orphans.length > 1) console.error('[auth] several orphan article authors found, relink skipped');
                return 0;
            }
            const result = await Article.updateMany({ authorId: orphans[0] }, { $set: { authorId: String(userId) } });
            console.error('[auth] relinked orphan articles to the official account:', result.modifiedCount);
            return result.modifiedCount || 0;
        },
        async createSession(record) {
            await ready();
            const doc = { ...record, expireAt: new Date(record.expiresAt) };
            try {
                await Session.create(doc);
            } catch (e) {
                const stale = Boolean(e && e.code === 11000 && e.keyPattern && e.keyPattern.th);
                if (!stale) throw e;
                console.error('[auth] dropping stale sessions index th_1');
                await Session.collection.dropIndex('th_1').catch(() => null);
                await Session.create(doc);
            }
        },
        async findSession(idHash) {
            await ready();
            const doc = await Session.findOne({ idHash: String(idHash) }).lean();
            if (!doc) return null;
            return {
                idHash: doc.idHash,
                userId: doc.userId,
                device: { jwk: { kty: doc.device.jwk.kty, crv: doc.device.jwk.crv, x: doc.device.jwk.x, y: doc.device.jwk.y }, thumbprint: doc.device.thumbprint },
                createdAt: doc.createdAt,
                lastSeenAt: doc.lastSeenAt,
                expiresAt: doc.expiresAt
            };
        },
        async touchSession(idHash, time) {
            await ready();
            await Session.updateOne({ idHash: String(idHash) }, { $set: { lastSeenAt: time } });
        },
        async deleteSession(idHash) {
            await ready();
            await Session.deleteOne({ idHash: String(idHash) });
        }
    };
}
