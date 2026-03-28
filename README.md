# Songwriter App

An AI-assisted songwriting tool built with React + Vite. Write and organise song sections (verse, chorus, bridge…), get line-by-line feedback from Claude, and record guide tracks directly in the browser.

## Requirements

- [Node.js](https://nodejs.org/) (v18+)
- A [Claude API key](https://console.anthropic.com/) (Anthropic — pay per use, very cheap for casual use)
- Chrome or Edge browser (the File System Access API isn't supported in Safari)
- OneDrive desktop app installed if you want songs to sync/persist across sessions

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in Chrome or Edge.

On first run:
1. Click the ⚙ Settings icon and paste in your Claude API key
2. Optionally pick a local folder (e.g. inside OneDrive) to save your songs to

## Features

- Section-based song editor (verse, chorus, bridge, pre-chorus, outro…)
- Per-line chord + lyric editing with edit history
- AI chat panel powered by Claude — ask for rewrites, feedback, chord suggestions
- Chat history compaction (auto-compacts at 20 messages to keep context lean)
- Guide track recording — record a voice memo against a click track
- Saves songs as plain JSON files to any local folder you choose

## Tech stack

- React 18 + Vite
- File System Access API for local file persistence
- Claude API (`claude-sonnet-4-6`) via `@anthropic-ai/sdk`
- Web Audio API for guide track recording and click track
