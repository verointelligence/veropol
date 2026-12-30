import mongoose from 'mongoose';

const schema = new mongoose.Schema({
    slug: { type: String, required: true, index: true },
    authorId: { type: String, required: true },
    body: { type: String, required: true, maxlength: 30000 },
    base: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now }
});

export default mongoose.models.Proposal || mongoose.model('Proposal', schema, 'vero_proposals');
