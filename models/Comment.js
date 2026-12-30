import mongoose from 'mongoose';

const schema = new mongoose.Schema({
    slug: { type: String, required: true, index: true },
    authorId: { type: String, required: true },
    text: { type: String, required: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now }
});

export default mongoose.models.Comment || mongoose.model('Comment', schema, 'vero_comments');
