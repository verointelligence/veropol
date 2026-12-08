import mongoose from 'mongoose';

const schema = new mongoose.Schema({
    topic: { type: String, required: true, maxlength: 16 },
    message: { type: String, required: true, maxlength: 2000 },
    contact: { type: String, default: '', maxlength: 254 },
    page: { type: String, default: '', maxlength: 200 },
    ipHash: { type: String, default: '', maxlength: 32, index: true },
    messageHash: { type: String, default: '', maxlength: 32 },
    status: { type: String, default: 'new', maxlength: 12 },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 365 }
});

export default mongoose.models.Feedback || mongoose.model('Feedback', schema);
