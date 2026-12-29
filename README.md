# BriefReady
Turns a vague project request into an editable brief with Confirmed / Unclear / Missing labels.

## Features
Review with quotes, negation/contradiction checks, project-type question checklists, editable brief, client reply loop with change history.

## Run
`npm install && npm run dev` (rules mode). For AI mode use `npx vercel dev` with `GEMINI_API_KEY` set.

## Deploy
Import the repo in Vercel (Vite preset) and add `GEMINI_API_KEY`. Optional: `GEMINI_MODEL`.

## Architecture
React UI -> /api/analyze (serverless, Gemini, quote verification) -> review. Rules fallback in `src/rules.js`. Missing items come from a fixed checklist.

## Limits
English only; the rules fallback knows a limited word list; quote checking does not prove a quote supports its label.

## Disclosure
Code was generated with AI assistance (Claude). Libraries: React, Vite. Service: Google Gemini API.
