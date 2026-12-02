# Vesper
A configurable, local-first desktop voice assistant by Tech Symphony.

## Features
- Electron desktop foundation with Windows, macOS and Linux packaging targets.
- Provider adapters for OpenAI-compatible APIs, Anthropic Messages and Google Gemini.
- Built-in profiles for OpenAI, Groq, xAI, DeepSeek, Mistral, OpenRouter, Anthropic and Gemini.
- Custom OpenAI-compatible endpoints and editable model IDs.
- API-key encryption using Electron safeStorage; credentials stay in the main process.
- Persistent local conversation history.
- Speech input through Web Speech when the installed runtime supports it.
- Spoken replies through operating-system speech synthesis.
- Configurable system prompt, speech language and speech rate.
- Request timeout and context-size limits.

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
Installers are written to release/. Build each OS target on its native runner.

## Provider setup
Open Settings, enter a provider's current model ID and API key, choose it as active and save. Custom endpoints must support the OpenAI Chat Completions-compatible /chat/completions route. Provider model availability and pricing are controlled by each provider.

## Privacy
API keys are encrypted with the operating system's secure credential facility. If secure storage is unavailable, Vesper refuses to save credentials as plain text. Keys are only read by the Electron main process. Conversation history is stored locally in the app user-data directory. Requests are sent directly to the selected AI provider.

## Limitations
Speech recognition depends on Web Speech support in Electron/Chromium and may require network access. Spoken output uses installed system voices. Wake-word activation, always-on background listening, offline speech recognition, local model inference, cloud sync and streaming token output are not implemented yet.

Created by **Shamik Ghosh** and developed by **Tech Symphony**.
