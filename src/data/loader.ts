export interface Question {
  id: string;
  question: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  answer: string;
  problem?: string;
  hint?: string;
  tier?: number;
  tierName?: string;
  solutionCode?: string;
  testCode?: string;
}

export interface TierInfo {
  tier: number;
  name: string;
  desc: string;
  color: string;
}

import fm from 'front-matter';

// Auto-discover all Markdown files in each category directory as raw strings
const vocabularyModules = import.meta.glob('./vocabulary/*.md', { eager: true, query: '?raw', import: 'default' });
const grammarModules = import.meta.glob('./grammar/*.md', { eager: true, query: '?raw', import: 'default' });
const phrasesModules = import.meta.glob('./phrases/*.md', { eager: true, query: '?raw', import: 'default' });
const cultureModules = import.meta.glob('./culture/*.md', { eager: true, query: '?raw', import: 'default' });

interface FrontmatterAttrs {
  id: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags?: string[];
}

function loadQuestions(modules: Record<string, any>): Question[] {
  return Object.values(modules).map((rawContent) => {
    // Parse frontmatter
    const { attributes, body } = fm<FrontmatterAttrs>(rawContent as string);
    const titleRegex = /^#\s+(.*)/m;
    const titleMatch = body.match(titleRegex);
    const title = titleMatch?.[1] || attributes.id;
    
    // Remove title from the body so it's not duplicated
    const bodyWithoutTitle = body.replace(titleRegex, '').trim();
    
    // Extract javascript:playground and javascript:tests code blocks (keeping for compatibility but mostly unused for German)
    let solutionCode: string | undefined;
    let testCode: string | undefined;
    let cleanBody = bodyWithoutTitle;

    const playgroundMatch = cleanBody.match(/```javascript:playground\n([\s\S]*?)\n```/);
    if (playgroundMatch) {
      solutionCode = playgroundMatch[1];
      cleanBody = cleanBody.replace(playgroundMatch[0], '').trim();
    }
    const testsMatch = cleanBody.match(/```javascript:tests\n([\s\S]*?)\n```/);
    if (testsMatch) {
      testCode = testsMatch[1];
      cleanBody = cleanBody.replace(testsMatch[0], '').trim();
    }

    cleanBody = cleanBody.replace(/### Solution\s*$/, '').trim();

    // Split by the --- separator if present to extract problem description vs answer
    const parts = cleanBody.split(/\n\s*---\s*\n/);
    let problem = '';
    let answer = '';
    
    if (parts.length > 1) {
      problem = parts[0].trim();
      answer = parts.slice(1).join('\n---\n').trim();
    } else {
      // If no separator, fallback to single answer field
      answer = parts[0].trim();
    }

    return {
      id: attributes.id,
      category: attributes.category,
      difficulty: attributes.difficulty || 'easy',
      tags: attributes.tags || [],
      question: title, // This will be the German word or phrase
      problem,
      answer, // This will be the English translation / explanation
      solutionCode,
      testCode,
    } as Question;
  }).sort((a, b) => a.id.localeCompare(b.id));
}

export const vocabularyQuestions = loadQuestions(vocabularyModules);
export const grammarQuestions = loadQuestions(grammarModules);
export const phrasesQuestions = loadQuestions(phrasesModules);
export const cultureQuestions = loadQuestions(cultureModules);

export const vocabularyCategories = [...new Set(vocabularyQuestions.map((q) => q.category))];
export const grammarCategories = [...new Set(grammarQuestions.map((q) => q.category))];
export const phrasesCategories = [...new Set(phrasesQuestions.map((q) => q.category))];
export const cultureCategories = [...new Set(cultureQuestions.map((q) => q.category))];

export const tiers: TierInfo[] = [
  { tier: 1, name: 'A1: Beginner', desc: "Basic greetings, numbers, and very simple sentences.", color: '#34d399' },
  { tier: 2, name: 'A2: Elementary', desc: "Everyday situations, simple past tense, basic grammar.", color: '#22d3ee' },
  { tier: 3, name: 'B1: Intermediate', desc: "Complex sentences, all cases, standard conversational German.", color: '#fbbf24' },
  { tier: 4, name: 'B2: Upper Intermediate', desc: "Fluent discussions, specialized vocabulary.", color: '#f87171' },
];

export const allQuestions = [
  ...vocabularyQuestions,
  ...grammarQuestions,
  ...phrasesQuestions,
  ...cultureQuestions,
];
