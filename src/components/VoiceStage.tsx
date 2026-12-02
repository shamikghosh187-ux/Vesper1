import {AudioLines,LoaderCircle,Mic,MicOff,Volume2} from 'lucide-react'

export type VoicePhase = 'ready' | 'listening' | 'thinking' | 'speaking' | 'error'

interface Props {
  phase: VoicePhase
  status: string
  providerName: string
  modelName: string
  onAction(): void
}

const phaseCopy: Record<VoicePhase, { eyebrow: string; title: string; hint: string }> = {
  ready: {
    eyebrow: 'VOICE ASSISTANT',
    title: 'I’m listening when you’re ready.',
    hint: 'Tap the microphone and speak naturally.'
  },
  listening: {
    eyebrow: 'MICROPHONE ACTIVE',
    title: 'Go ahead. I’m listening.',
    hint: 'Speak clearly. I’ll respond when you finish.'
  },
  thinking: {
    eyebrow: 'PROCESSING YOUR VOICE',
    title: 'Let me think that through.',
    hint: 'Your request is being processed.'
  },
  speaking: {
    eyebrow: 'VOICE RESPONSE',
    title: 'Here’s what I have for you.',
    hint: 'Vesper is speaking. Tap to interrupt.'
  },
  error: {
    eyebrow: 'VOICE NEEDS ATTENTION',
    title: 'Let’s try that again.',
    hint: 'Check microphone permission, then tap to speak.'
  }
}

export default function VoiceStage({phase,status,providerName,modelName,onAction}:Props) {
  const copy = phaseCopy[phase]
  const Icon = phase === 'listening' ? MicOff
    : phase === 'thinking' ? LoaderCircle
      : phase === 'speaking' ? Volume2
        : phase === 'error' ? Mic
          : AudioLines

  const actionLabel = phase === 'listening' ? 'Stop listening'
    : phase === 'speaking' ? 'Interrupt voice reply'
      : 'Start speaking'

  return (
    <section className={'voice-stage voice-stage--'+phase} aria-live="polite">
      <div className="voice-stage__eyebrow"><span />{copy.eyebrow}</div>
      <div className="voice-visual">
        <div className="voice-visual__ring voice-visual__ring--outer" aria-hidden="true" />
        <div className="voice-visual__ring voice-visual__ring--middle" aria-hidden="true" />
        <div className="voice-visual__ring voice-visual__ring--inner" aria-hidden="true" />
        <button
          className="voice-visual__button"
          type="button"
          onClick={onAction}
          aria-label={actionLabel}
          title={actionLabel}
          disabled={phase === 'thinking'}
        >
          <Icon size={34} strokeWidth={1.7} />
        </button>
        <div className="voice-visual__bars" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/></div>
      </div>
      <h1>{copy.title}</h1>
      <p className="voice-stage__hint">{copy.hint}</p>
      <p className="voice-stage__status">{status}</p>
      <div className="voice-stage__provider">
        <span>{providerName || 'No provider selected'}</span>
        <i />
        <span>{modelName || 'Choose a model in Settings'}</span>
      </div>
      <p className="voice-stage__footnote">VOICE IN · VOICE OUT · NO TYPING</p>
    </section>
  )
}
