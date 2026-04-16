import { Router, Request, Response } from 'express';

const router = Router();

const OLLAMA_BASE = 'http://localhost:11434';

// Proxy chat to Ollama with streaming
router.post('/', async (req: Request, res: Response) => {
  const { model, messages, keep_alive = '10m' } = req.body;

  try {
    const ollamaRes = await fetch(`${OLLAMA_BASE}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        keep_alive,
        options: { num_ctx: 2048 },
      }),
    });

    if (!ollamaRes.ok || !ollamaRes.body) {
      res.status(502).json({ error: 'Ollama not responding' });
      return;
    }

    // Stream the response through
    res.setHeader('Content-Type', 'application/x-ndjson');
    res.setHeader('Transfer-Encoding', 'chunked');

    const reader = ollamaRes.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(decoder.decode(value, { stream: true }));
    }

    res.end();
  } catch {
    res.status(502).json({ error: 'Cannot connect to Ollama' });
  }
});

// Warm model
router.post('/warm', async (req: Request, res: Response) => {
  const { model } = req.body;
  try {
    await fetch(`${OLLAMA_BASE}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: 'hi' }],
        keep_alive: '10m',
        stream: false,
        options: { num_predict: 1 },
      }),
    });
    res.json({ status: 'warm' });
  } catch {
    res.status(502).json({ error: 'Ollama not available' });
  }
});

// Check Ollama status
router.get('/status', async (_req: Request, res: Response) => {
  try {
    const r = await fetch(`${OLLAMA_BASE}/api/tags`);
    const data = await r.json() as { models?: { name: string }[] };
    res.json({ running: true, models: data.models?.map((m) => m.name) || [] });
  } catch {
    res.json({ running: false, models: [] });
  }
});

export default router;
