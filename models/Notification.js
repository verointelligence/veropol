import mongoose from 'mongoose';

const schema = new mongoose.Schema({
    userId: { type: String, required: true },
    actorId: { type: String, required: true },
    type: { type: String, enum: ['follow', 'request', 'accepted'], required: true },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 }
});

schema.index({ userId: 1, actorId: 1, type: 1 }, { unique: true });

export default mongoose.models.Notification || mongoose.model('Notification', schema, 'vero_notifications');
