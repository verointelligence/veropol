import mongoose from 'mongoose';

const schema = new mongoose.Schema({
    from: { type: String, required: true },
    to: { type: String, required: true },
    status: { type: String, enum: ['pending', 'accepted'], default: 'accepted' },
    createdAt: { type: Date, default: Date.now }
});

schema.index({ from: 1, to: 1 }, { unique: true });
schema.index({ to: 1, status: 1, createdAt: -1 });

export default mongoose.models.Follow || mongoose.model('Follow', schema, 'vero_follows');
