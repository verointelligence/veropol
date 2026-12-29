import connect from '@/lib/db';
import User from '@/models/User';
import Article from '@/models/Article';

export async function findByHandle(query) {
    const term = String(query || '').slice(1).toLowerCase().replace(/[^a-z0-9_ ]/g, '').trim().slice(0, 40);
    if (term.length < 2 || !(await connect())) return { term, people: [], articles: [] };
    const match = new RegExp(term, 'i');
    const people = await User.find({ banned: { $ne: true }, $or: [{ username: match }, { displayName: match }] }).select('username displayName avatarVersion').limit(12).lean();
    const articles = await Article.find({ status: 'published', $or: [{ title: match }, { authorId: { $in: people.map(p => String(p._id)) } }] }).sort({ createdAt: -1 }).limit(20).select('slug title summary').lean();
    return { term, people, articles };
}
