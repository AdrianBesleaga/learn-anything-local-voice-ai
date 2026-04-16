import { Router, Request, Response } from 'express';
import { Progress } from '../models/Progress.js';

const router = Router();

// Get all progress
router.get('/', async (_req: Request, res: Response) => {
  const progress = await Progress.find().sort({ topic: 1, questionId: 1 });
  res.json(progress);
});

// Get progress by topic
router.get('/:topic', async (req: Request, res: Response) => {
  const progress = await Progress.find({ topic: req.params.topic });
  res.json(progress);
});

// Update or create progress for a question
router.put('/:topic/:questionId', async (req: Request, res: Response) => {
  const { topic, questionId } = req.params;
  const { status, score, notes, subtopic } = req.body;

  const progress = await Progress.findOneAndUpdate(
    { topic, questionId },
    {
      $set: {
        status,
        score,
        notes,
        subtopic: subtopic || '',
        lastReviewed: new Date(),
      },
    },
    { upsert: true, new: true },
  );

  res.json(progress);
});

// Get summary stats
router.get('/stats/summary', async (_req: Request, res: Response) => {
  const stats = await Progress.aggregate([
    {
      $group: {
        _id: '$topic',
        total: { $sum: 1 },
        learned: { $sum: { $cond: [{ $eq: ['$status', 'learned'] }, 1, 0] } },
        needsReview: { $sum: { $cond: [{ $eq: ['$status', 'needs-review'] }, 1, 0] } },
        avgScore: { $avg: '$score' },
      },
    },
  ]);
  res.json(stats);
});

// Review progress using SM-2 algorithm
router.post('/:topic/:questionId/review', async (req: Request, res: Response) => {
  const { topic, questionId } = req.params;
  const { grade } = req.body; // grade from 1 to 4: 1(Again), 2(Hard), 3(Good), 4(Easy)
  const { subtopic } = req.body;

  // Map 1-4 UI grades to 0-5 SM2 grades
  // 1: Again (0)
  // 2: Hard (3)
  // 3: Good (4)
  // 4: Easy (5)
  const sm2Grade = grade === 1 ? 0 : grade === 2 ? 3 : grade === 3 ? 4 : 5;

  let progress = await Progress.findOne({ topic, questionId });

  if (!progress) {
    progress = new Progress({ topic, questionId, subtopic: subtopic || '' });
  } else if (!progress.subtopic && subtopic) {
    progress.subtopic = subtopic;
  }

  let { interval = 0, repetition = 0, easeFactor = 2.5 } = progress as any;

  if (sm2Grade >= 3) {
    if (repetition === 0) {
      interval = 1;
    } else if (repetition === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    repetition += 1;
  } else {
    repetition = 0;
    // We only reset interval to 1 on failure
    interval = 1;
  }

  easeFactor = easeFactor + (0.1 - (5 - sm2Grade) * (0.08 + (5 - sm2Grade) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;

  const nextReviewDate = new Date();
  nextReviewDate.setDate(nextReviewDate.getDate() + interval);

  (progress as any).interval = interval;
  (progress as any).repetition = repetition;
  (progress as any).easeFactor = easeFactor;
  (progress as any).nextReviewDate = nextReviewDate;
  progress.lastReviewed = new Date();
  
  if (sm2Grade >= 4) progress.status = 'learned';
  else if (sm2Grade === 3) progress.status = 'needs-review';

  await progress.save();

  res.json(progress);
});

export default router;
