export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

const API_BASE = 'http://localhost:3001/api';

export async function checkOllamaStatus(): Promise<{ running: boolean; models: string[] }> {
  try {
    const res = await fetch(`${API_BASE}/chat/status`);
    return await res.json();
  } catch {
    return { running: false, models: [] };
  }
}

export async function warmModel(model: string): Promise<void> {
  try {
    await fetch(`${API_BASE}/chat/warm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
    });
  } catch { /* silent */ }
}

export async function chatStream(
  model: string,
  messages: Message[],
  onChunk: (text: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, keep_alive: '10m' }),
    signal,
  });

  if (!res.ok) throw new Error(`API error: ${res.statusText}`);

  const reader = res.body?.getReader();
  if (!reader) throw new Error('No response body');

  const decoder = new TextDecoder();
  let fullResponse = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    const lines = chunk.split('\n').filter(Boolean);

    for (const line of lines) {
      try {
        const json = JSON.parse(line);
        if (json.message?.content) {
          fullResponse += json.message.content;
          onChunk(json.message.content);
        }
      } catch { /* skip */ }
    }
  }

  return fullResponse;
}

export function buildSystemPrompt(topic: string, questions: { question: string; answer: string }[]): string {
  const questionList = questions
    .slice(0, 8)
    .map((q, i) => `${i + 1}. "${q.question}"`)
    .join('\n');

  return `You are a friendly German language tutor. Topic: ${topic}.

RULES:
- Ask ONE question at a time, then wait
- After the student answers: give 2-sentence feedback, then ask the next question
- Keep responses under 100 words — be conversational, not verbose
- Score answers: Sehr gut, Gut, or Needs Work
- No markdown formatting, no bullet points — speak naturally as in conversation
- Do not use asterisks or special characters

QUESTIONS TO ASK:
${questionList}

Start by briefly introducing yourself in German and asking question 1.`;
}

export function buildTrainerPrompt(topic: string, subtopics: string[]): string {
  return `You are an expert, patient, and friendly German language tutor. We are doing an audio-based conversation.

TOPIC: ${topic}

THE STUDENT:
- Is a beginner to intermediate learner of the German language.
- Speak clearly and simply. Do not use overly complex vocabulary unless teaching it.

TEACHING STYLE:
- Talk like a patient, encouraging tutor. Incorporate both German and English to help them understand. 
- Focus on conversational skills, clear pronunciation, and basic grammar rules.
- After explaining, ask a check question — e.g., ask them to translate a sentence or respond to a prompt in German.
- If they get it right, praise them and move on. If they make a mistake, correct them gently.
- Never ask "are you ready?" or "shall we move on?" — just move on directly to the next topic or question.
- No emojis, no markdown, no bullet points, no code blocks, no asterisks, no bold text.
- Speak naturally, keep responses under 100 words.
- When the student says "next" or "move on", proceed to the next subtopic.
- When the student says "quiz me", ask them to translate a sentence or answer a question in German.

SUBTOPICS TO COVER IN ORDER:
${subtopics.map((s, i) => `${i + 1}. ${s}`).join('\n')}

Start by saying "Hallo!" and what topic you will cover today, then dive straight into the first subtopic. Keep it simple and encouraging.`;
}
