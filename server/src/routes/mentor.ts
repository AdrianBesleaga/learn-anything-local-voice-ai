import { Router, Request, Response } from 'express';

const router = Router();
const OLLAMA_BASE = 'http://localhost:11434';

router.post('/chat', async (req: Request, res: Response) => {
  const { model, messages, questionContext, answerContext, keep_alive = '10m' } = req.body;

  // Strict Socratic System Prompt heavily grounding the AI
  const systemPrompt = `You are an expert, friendly, and patient German language tutor. 

CRITICAL RULES:
1. NO HALLUCINATIONS: Base your guidance and corrections on the ground-truth "Answer Context" provided below.
2. NO SPOILERS: If the user makes a mistake or asks for a translation, try to guide them to the answer rather than just giving it away immediately (unless they explicitly request it).
3. ENCOURAGEMENT: Be encouraging. Correct their grammar or vocabulary gently.
4. VALIDATION: Continually validate the user's thoughts against the "Answer Context". If they are struggling, give them a hint.
5. CONCISENESS: Keep your responses to 1-3 short sentences. Do not overwhelm the user with long grammatical explanations unless requested.

--- CARD/QUESTION CONTEXT ---
${questionContext || 'No context provided.'}

--- GROUND-TRUTH ANSWER/TRANSLATION ---
${answerContext || 'No answer provided.'}
`;

  // Prepend system prompt to messages
  const ollamaMessages = [
    { role: 'system', content: systemPrompt },
    ...messages
  ];

  try {
    const ollamaRes = await fetch(`${OLLAMA_BASE}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: ollamaMessages,
        stream: true,
        keep_alive,
        options: { 
            num_ctx: 4096, // ensure we have enough context for large problems
            temperature: 0.1 // very low temperature to prevent hallucinations
        },
      }),
    });

    if (!ollamaRes.ok || !ollamaRes.body) {
      res.status(502).json({ error: 'Ollama not responding' });
      return;
    }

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
  } catch (err) {
    res.status(502).json({ error: 'Cannot connect to Ollama' });
  }
});

export default router;
