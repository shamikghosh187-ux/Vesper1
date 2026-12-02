export interface VoiceCallbacks {
  onTranscript(text: string, isFinal: boolean): void
  onState(state: 'idle' | 'listening' | 'error'): void
  onError(message: string): void
  onSpeechState?(speaking: boolean): void
}

type RecognitionResult = { transcript: string }
type RecognitionEvent = {
  resultIndex: number
  results: ArrayLike<ArrayLike<RecognitionResult> & { isFinal?: boolean }>
}
type RecognitionInstance = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onstart: (() => void) | null
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: { error?: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionConstructor = new () => RecognitionInstance

export class VoiceController {
  private recognition: RecognitionInstance | null = null
  private callbacks: VoiceCallbacks
  private listening = false
  private generation = 0
  private utterance: SpeechSynthesisUtterance | null = null

  constructor(callbacks: VoiceCallbacks) {
    this.callbacks = callbacks
  }

  get isListening() {
    return this.listening
  }

  get supportsRecognition() {
    const api = window as Window & {
      SpeechRecognition?: RecognitionConstructor
      webkitSpeechRecognition?: RecognitionConstructor
    }
    return Boolean(api.SpeechRecognition || api.webkitSpeechRecognition)
  }

  startRecognition(language = 'en-US') {
    const api = window as Window & {
      SpeechRecognition?: RecognitionConstructor
      webkitSpeechRecognition?: RecognitionConstructor
    }
    const Constructor = api.SpeechRecognition || api.webkitSpeechRecognition

    if (!Constructor) {
      this.callbacks.onError('Voice input is not supported by this browser. Try the latest Chrome or Edge.')
      this.callbacks.onState('error')
      return false
    }

    this.stopRecognition()
    const instance = new Constructor()
    instance.lang = language
    instance.interimResults = true
    instance.continuous = false
    const generation = ++this.generation

    instance.onstart = () => {
      if (generation !== this.generation) return
      this.listening = true
      this.callbacks.onState('listening')
    }

    instance.onresult = event => {
      if (generation !== this.generation) return
      let finalText = ''
      let interimText = ''

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        const transcript = result?.[0]?.transcript || ''
        if (result?.isFinal) finalText += transcript
        else interimText += transcript
      }

      if (finalText.trim()) this.callbacks.onTranscript(finalText.trim(), true)
      else if (interimText.trim()) this.callbacks.onTranscript(interimText.trim(), false)
    }

    instance.onerror = event => {
      if (generation !== this.generation) return
      this.listening = false
      this.callbacks.onState('error')
      this.callbacks.onError(this.errorMessage(event.error))
    }

    instance.onend = () => {
      if (generation !== this.generation) return
      this.listening = false
      this.callbacks.onState('idle')
      this.recognition = null
    }

    this.recognition = instance

    try {
      instance.start()
      return true
    } catch {
      this.callbacks.onError('The microphone could not start. Check browser microphone permissions.')
      this.callbacks.onState('error')
      return false
    }
  }

  stopRecognition() {
    this.generation += 1
    if (this.recognition) {
      try {
        this.recognition.stop()
      } catch {
        this.recognition.abort()
      }
    }
    this.recognition = null
    this.listening = false
    this.callbacks.onState('idle')
  }

  speak(text: string, options: { rate?: number; pitch?: number; language?: string } = {}) {
    if (!('speechSynthesis' in window)) {
      this.callbacks.onError('Spoken replies are not supported by this browser.')
      return false
    }

    this.cancelSpeech()
    const spokenText = text
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/\[(.*?)\]\(.*?\)/g, '$1')
      .replace(/\n+/g, '. ')
      .trim()
    const utterance = new SpeechSynthesisUtterance(spokenText)
    utterance.rate = options.rate ?? 1
    utterance.pitch = options.pitch ?? 1
    utterance.lang = options.language ?? 'en-US'
    utterance.onstart = () => this.callbacks.onSpeechState?.(true)
    utterance.onend = () => {
      if (this.utterance === utterance) this.utterance = null
      this.callbacks.onSpeechState?.(false)
    }
    utterance.onerror = () => {
      if (this.utterance === utterance) this.utterance = null
      this.callbacks.onSpeechState?.(false)
      this.callbacks.onError('Spoken playback was interrupted.')
    }
    this.utterance = utterance
    window.speechSynthesis.speak(utterance)
    return true
  }

  cancelSpeech() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    this.utterance = null
    this.callbacks.onSpeechState?.(false)
  }

  dispose() {
    this.stopRecognition()
    this.cancelSpeech()
  }

  private errorMessage(code?: string) {
    const messages: Record<string, string> = {
      'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser.',
      'no-speech': 'I did not hear anything. Tap the microphone and try again.',
      'audio-capture': 'No microphone was detected. Check your audio input device.',
      network: 'Voice recognition needs an internet connection in this browser.'
    }
    return messages[code || ''] || 'Voice recognition stopped unexpectedly. Tap the microphone to try again.'
  }
}
