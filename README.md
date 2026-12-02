# ExamForge AI

## Run locally

This project uses a small Node.js server for static pages and the Gemini API. Node.js 20 or newer is required.

1. Copy `.env.example` to `.env` (in PowerShell: `Copy-Item .env.example .env`).
2. Create a Gemini API key in Google AI Studio and put it in `.env` as `GEMINI_API_KEY=your_key`. Never put the key in browser JavaScript or commit `.env`.
3. Run `npm start` from the project folder.
4. Open `http://127.0.0.1:3000`.

The server reads `GEMINI_API_KEY`, `HOST`, and `PORT` from the process environment; values set in the environment take precedence over `.env`. The default address is local-only (`127.0.0.1:3000`).

Live chat and question generation send the user's prompt, relevant question-bank context, and (when generating from a document) extracted document text to Gemini. Do not submit student records, credentials, or other sensitive personal information.

Generated assessment items are drafts, not validated exam content. Educators must verify factual correctness, answer keys, accessibility, and alignment before use.

## Deployment and security

The app's demo sign-in is stored in the browser and is not server authentication. The built-in per-IP request limit is only a basic safeguard; before exposing this server publicly, add real user authentication, per-user usage limits, HTTPS, and appropriate data-retention controls. Do not treat the browser's account or credit UI as authorization or billing enforcement.
