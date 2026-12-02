# Vesper

A local-first AI assistant by Tech Symphony, available as a desktop application and a browser preview.

## Features
- Shared React interface for Electron desktop and browser deployments.
- Desktop packaging targets for Windows, macOS and Linux.
- Browser chat through a Vercel server-side provider adapter.
- Provider adapters for OpenAI-compatible APIs, Anthropic Messages and Google Gemini.
- Built-in profiles for OpenAI, Groq, xAI, DeepSeek, Mistral, OpenRouter, Anthropic and Gemini.
- Custom HTTPS provider endpoints and editable model IDs.
- Desktop API-key encryption using Electron safeStorage.
- Browser API keys held in tab-scoped session storage and cleared when the tab closes.
- Browser conversations and preferences stored in that browser's local storage.
- Persistent desktop conversation history.
- Speech input through Web Speech where supported.
- Spoken replies through operating-system or browser speech synthesis.
- Configurable system prompt, speech language and speech rate.

## Development
Requires Node.js 20.19+ or 22.12+.
```bash
npm install
npm run typecheck
npm run dev
```

## Build
```bash
npm run package
```
Desktop installers are written to `release/`. Build each OS target on its native runner.

## Web deployment
The Vercel deployment publishes the renderer from `out/renderer` and exposes `/api/chat` as a serverless function. Configure the Vercel project to use the repository root and the checked-in `vercel.json`.

In the browser, open Settings, select a provider, enter its API key and save. The key is held in `sessionStorage` for the current tab and is sent over HTTPS to the Vercel chat function when a request is made. The function forwards the request to the selected provider and does not persist the key. Browser session storage is not encrypted; use the desktop app for OS-backed credential encryption. Browser conversation history is stored locally in that browser and is not synced between devices.

The web function accepts HTTPS endpoints only and rejects hostnames that resolve to private network addresses. Redirects are disabled for provider requests.

## Desktop provider setup
Open Settings, enter a provider's current model ID and API key, choose it as active and save. Credentials are encrypted with the operating system's secure credential facility. If secure storage is unavailable, Vesper refuses to save credentials as plain text. Custom endpoints must support the OpenAI Chat Completions-compatible `/chat/completions` route.

## Limitations
Speech recognition depends on Web Speech support in the installed runtime and may require network access. Spoken output uses available system or browser voices. Wake-word activation, always-on background listening, offline speech recognition, local model inference, cloud sync and streaming token output are not implemented yet.

Created by **Shamik Ghosh** and developed by **Tech Symphony**.
