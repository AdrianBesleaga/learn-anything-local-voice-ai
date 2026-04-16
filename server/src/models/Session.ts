import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
  type: { type: String, enum: ['interview', 'trainer'], required: true },
  topic: { type: String, required: true },
  startedAt: { type: Date, default: Date.now },
  endedAt: { type: Date, default: null },
  questionsAsked: { type: Number, default: 0 },
  summary: { type: String, default: '' },
}, { timestamps: true });

export const Session = mongoose.model('Session', sessionSchema);
