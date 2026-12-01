import mongoose from 'mongoose';

const schema = new mongoose.Schema({
    key: { type: String, required: true, unique: true, maxlength: 64 },
    title: { type: String, default: '', maxlength: 400 },
    description: { type: String, default: '', maxlength: 600 },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 60 }
});

export default mongoose.models.Translation || mongoose.model('Translation', schema);
