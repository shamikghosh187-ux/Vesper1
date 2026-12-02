# Vesper
A configurable, local-first desktop voice assistant by Tech Symphony.

## Features
- Electron desktop app foundation for Windows, macOS, and Linux.
- Typed chat with configurable system instructions.
- Speech input using Web Speech recognition when the runtime and OS support it.
- Spoken replies using system text-to-speech voices.
- Provider routing for OpenAI, Groq, xAI, DeepSeek, Anthropic, Gemini, and custom OpenAI-compatible endpoints.
- Provider calls execute in Electron's main process; keys never enter the renderer.
- API keys are encrypted using Electron safeStorage on the local device.

## Run
Requires Node.js 20.19+ or 22.12+.
```sh
npm install
npm run dev
```

## Package installers
```sh
npm run package
```
Output is written to release/.

## Setup
Open Settings, enter the model ID and API key for a provider, choose it as active, and save. Provider model availability and pricing are controlled by each provider. Custom endpoints must support the OpenAI Chat Completions-compatible /chat/completions route.

Voice input depends on Web Speech API support in the runtime and operating system. If unavailable, typed chat still works. Spoken replies use the operating system speech synthesis voices.

## Security
Vesper refuses to persist keys when OS-backed secure storage is unavailable. Never commit personal API keys. Requests are sent directly from the desktop app to the selected provider. Vesper currently does not include wake-word detection, background listening, cloud sync, or local offline speech recognition.

Created by Shamik Ghosh and developed by Tech Symphony.