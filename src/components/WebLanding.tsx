import { ArrowUpRight, Download, Github, ShieldCheck } from 'lucide-react'

const releasesUrl = 'https://github.com/shamikghosh187-ux/Vesper1/releases'
const sourceUrl = 'https://github.com/shamikghosh187-ux/Vesper1'

export default function WebLanding() {
  return (
    <main className="web-landing">
      <div className="web-landing__glow" aria-hidden="true" />
      <section className="web-landing__content">
        <a className="web-landing__brand" href={sourceUrl} aria-label="Vesper source repository">
          <span className="web-landing__brand-mark"><AudioMark /></span>
          <span>VESPER<small>BY TECH SYMPHONY</small></span>
        </a>

        <div className="web-landing__eyebrow"><span /> DESKTOP AI ASSISTANT</div>
        <h1>Your assistant.<br /><em>Your desktop.</em></h1>
        <p className="web-landing__intro">
          Vesper is a local-first desktop assistant with voice input, spoken replies,
          private conversation history and support for multiple AI providers.
        </p>

        <div className="web-landing__notice">
          <ShieldCheck size={19} />
          <p>
            <strong>This is the web preview.</strong>
            Vesper’s secure settings and desktop features run inside the installed
            application, so they are not available in a regular browser tab.
          </p>
        </div>

        <div className="web-landing__actions">
          <a className="web-landing__primary" href={releasesUrl} target="_blank" rel="noreferrer">
            <Download size={17} /> View desktop releases <ArrowUpRight size={15} />
          </a>
          <a className="web-landing__secondary" href={sourceUrl} target="_blank" rel="noreferrer">
            <Github size={17} /> Explore source
          </a>
        </div>

        <div className="web-landing__footer">
          <span>LOCAL-FIRST BY DESIGN</span>
          <span>CREATED BY SHAMIK GHOSH · TECH SYMPHONY</span>
        </div>
      </section>
    </main>
  )
}

function AudioMark() {
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label="Audio waveform">
      <path d="M4 9v6M8 5v14M12 2v20M16 7v10M20 9v6" />
    </svg>
  )
}
