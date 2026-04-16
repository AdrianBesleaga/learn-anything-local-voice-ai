import mongoose from 'mongoose';

const progressSchema = new mongoose.Schema({
  topic: { type: String, required: true },        // e.g., "java", "coding", "system-design"
  subtopic: { type: String, default: '' },         // e.g., "concurrency", "arrays"
  questionId: { type: String, required: true },    // matches the JSON file id
  status: {
    type: String,
    enum: ['not-started', 'needs-review', 'learned'],
    default: 'not-started',
  },
  score: { type: Number, default: 0, min: 0, max: 100 },
  lastReviewed: { type: Date, default: null },
  notes: { type: String, default: '' },            // AI-generated summary
  
  // Spaced Repetition (SM-2)
  interval: { type: Number, default: 0 },
  repetition: { type: Number, default: 0 },
  easeFactor: { type: Number, default: 2.5 },
  nextReviewDate: { type: Date, default: Date.now },
}, { timestamps: true });

progressSchema.index({ topic: 1, questionId: 1 }, { unique: true });

export const Progress = mongoose.model('Progress', progressSchema);
