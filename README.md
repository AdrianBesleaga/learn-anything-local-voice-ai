# 🇩🇪 Learn German — AI-Powered Language Tutor

An interactive language learning application with a **voice-based AI tutor**, **mock conversations**, and a comprehensive spaced repetition flashcard system. Runs entirely locally on your machine for maximum privacy and zero latency.

## Features

| Feature | Description |
|---------|-------------|
| 🎙️ **Mock Conversation** | Voice-based roleplay scenarios with instant AI feedback |
| 🧠 **AI Tutor** | Conversational mentor that teaches grammar, vocabulary, and culture |
| 🔁 **Spaced Repetition** | SM-2 flashcard algorithm to guarantee memory retention |
| 📚 **Vocabulary & Grammar** | Comprehensive baseline lessons covering A1/A2 German |
| 🗣️ **Phrases & Culture** | Crucial cultural etiquette and everyday conversational phrases |

## Why a Local AI Tutor?

| | Local (this app) | Cloud AI (Duolingo Max, ChatGPT) |
|---|---|---|
| **Privacy** | Your voice and mistakes stay on your machine | Cloud provider processes your data |
| **Cost** | Free forever, unlimited practice | Strict paywalls or subscription limits |
| **Offline** | Works entirely without internet access | Requires constant connection |
| **Customization** | Full control over prompts, lesson plans, and voices | Closed ecosystem |
| **Latency** | ~2-3s (model stays loaded in your GPU) | ~1-2s (network dependent) |

## Architecture

```text
React + Vite (Frontend)  ←→  Node.js/Express (Backend, port 3001)
                                ├── kokoro-js — Natural TTS Voices
                                ├── Ollama — Local LLM (e.g. qwen3:4b)
                                └── MongoDB — SM-2 Progress tracking
```

## Prerequisites

- **Node.js** ≥ 20
- **Docker** (for MongoDB) or a local MongoDB instance
- **Ollama** — [ollama.com](https://ollama.com)
- **Chrome** (Required for the Web Speech API / Voice recognition)

## Quick Start

### 1. Start MongoDB (For progress tracking)
```bash
docker compose up -d
```

### 2. Pull the AI model
```bash
ollama pull qwen3:4b
```

### 3. Install & Start
Because of our npm workspaces setup, you can install and run everything from the root folder:

```bash
npm install
npm run dev
```

> **Note**: This will intelligently start the Vite frontend (`localhost:5174`) and the Express backend (`localhost:3001`) simultaneously. The first TTS request will fetch the Kokoro ONNX model (~280MB) automatically.

### 4. Open in Chrome
Navigate to `http://localhost:5173 / 5174` and use the sidebar to access your AI Tutor or Flashcards!

## Voice Commands (during AI Tutor sessions)

| Command | Effect |
|---------|--------|
| "Explain more" | Deep dive into a grammar rule |
| "Give me an example" | Provides a concrete German sentence |
| "Next topic" | Skips to the next lesson |
| "Quiz me" | Triggers the AI to test your knowledge verbally |

## Project Structure

```text
German/
├── src/                    # React frontend
│   ├── components/
│   │   ├── InterviewSimulator.tsx   # Voice mock conversation
│   │   ├── TrainerMode.tsx          # AI language tutor
│   │   ├── FlashcardsMode.tsx       # Spaced repetition engine
│   │   ├── QuestionPage.tsx         # Category browser
│   │   └── Sidebar.tsx              # Navigation
│   ├── hooks/
│   │   ├── useSpeechRecognition.ts  # Browser STT (Listen)
│   │   └── useSpeechSynthesis.ts    # Kokoro TTS client (Speak)
│   ├── lib/
│   │   └── ollama.ts                # Prompt logic 
│   └── data/                        # Markdown curriculum
│       ├── culture/
│       ├── grammar/
│       ├── phrases/
│       └── vocabulary/
├── server/                 # Node.js backend
│   └── src/
│       ├── index.ts                 # Express app
│       ├── routes/
│       │   ├── tts.ts               # Kokoro TTS endpoint
│       │   ├── chat.ts              # Ollama streaming proxy
│       │   └── mentor.ts            # Socratic AI hints
│       └── models/
│           └── Progress.ts          # Flashcard retention schema
└── docker-compose.yml      # MongoDB
```

## Tech Stack

- **Frontend**: React, Vite, Tailwind CSS, React Markdown
- **Backend**: Express, Mongoose
- **TTS**: kokoro-js (Natural human-like voices)
- **LLM**: Ollama (qwen3:4b, local inference)
- **STT**: Web Speech API (Native Chrome)
- **Database**: MongoDB 8

## License

Private — built for personal language learning.
