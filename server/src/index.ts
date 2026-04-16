import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import chatRoutes from './routes/chat.js';

import progressRoutes from './routes/progress.js';
import mentorRoutes from './routes/mentor.js';
import ttsRoutes from './routes/tts.js';

const app = express();
const PORT = 3001;
const MONGO_URI = 'mongodb://localhost:27017/interview_prep';

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/chat', chatRoutes); // /api/chat, /api/chat/warm, /api/chat/status
app.use('/api/mentor', mentorRoutes);
app.use('/api/tts', ttsRoutes);

app.use('/api/progress', progressRoutes); // /api/progress CRUD

// Root health
app.get('/api/status', (_req, res) => {
  res.json({
    server: 'ok',
    mongo: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

// Start
async function start() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ MongoDB connected');
  } catch (err) {
    console.warn('⚠️  MongoDB not available — progress tracking disabled');
    console.warn('   Install: brew install mongodb-community && brew services start mongodb-community');
  }

  app.listen(PORT, () => {
    console.log(`🚀 Interview Prep Server running on http://localhost:${PORT}`);
    console.log(`   TTS:      /api/tts?text=hello&voice=bm_daniel`);
    console.log(`   Chat:     POST /api/chat`);
    console.log(`   Progress: /api/progress`);
    console.log(`   Status:   /api/status`);
  });
}

start();
