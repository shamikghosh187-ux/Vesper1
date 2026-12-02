# Vesper

Vesper is a voice-first AI assistant by Tech Symphony. Conversation is spoken: the user talks, Vesper listens, processes the request and speaks the reply. There is no text-chat composer or message-bubble interface.

## Experience
- One-tap voice input with automatic submission when speech recognition detects the end of an utterance.
- Spoken AI responses with listening, thinking, speaking and error states.
- Animated central voice interface with microphone control.
- Voice-oriented conversation context and recent conversation history.
- Voice settings for recognition language and speech rate.
- Local commands for help, date, time and calculations.
- Provider support for OpenAI-compatible APIs, Anthropic Messages and Google Gemini.

## Desktop application
- Electron desktop application with Windows, macOS and Linux packaging targets.
- API keys encrypted through Electron safeStorage.
- Conversation history stored in the desktop app's user data directory.
- Provider requests sent directly to the selected provider.

## Browser preview
- The same voice-first interface runs in a regular browser.
- Browser conversation history and preferences are stored in that browser's local storage.
- Browser API keys are held in tab-scoped session storage and are cleared when the tab closes. They are not encrypted.
- Browser chat uses the Vercel `/api/chat` serverless function to forward provider requests over HTTPS.
- Use the desktop app when OS-backed credential encryption is required.

The browser needs microphone permission and a browser that supports the Web Speech recognition API (for example, current Chrome or Edge). Spoken replies require browser speech synthesis support. Speech recognition may require network access.

## Development
Requires Node.js 20.19+ or 22.12+.
```bash
npm install
npm run typecheck
npm run dev
```

## Desktop build
```bash
npm run package
```
Desktop installers are written to `release/`.

## Web deployment
Vercel publishes the renderer from `out/renderer` and exposes `/api/chat`. Use the repository root and the checked-in `vercel.json` settings.

Created by **Shamik Ghosh** and developed by **Tech Symphony**.
