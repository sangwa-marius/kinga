import { Chip, Cloud, Ledger, Mask } from './icons';

export function AboutView() {
  return (
    <div>
      <div className="hero">
        <span className="eyebrow">
          <span className="eyebrow-dot" /> How Kinga works
        </span>
        <h1>The cloud never needs to know who you are.</h1>
        <p>
          Clinics, legal-aid desks, HR teams and NGOs handle letters full of names, ID numbers and health details every day.
          Cloud AI could save them hours, but uploading that data is often against the law and always a risk. Kinga uses
          Firebase AI Logic hybrid inference to make the <em>device/cloud boundary a privacy boundary</em>.
        </p>
      </div>

      <div className="grid3">
        <div className="card feature" style={{ '--k': 'var(--device)' } as React.CSSProperties}>
          <div className="ficon"><Chip /></div>
          <h3>Scan on device</h3>
          <p>Local rules and Gemini Nano (Chrome's Prompt API, called through Firebase AI Logic) find names, IDs, phone numbers, addresses and health details. The raw text is never uploaded to be scanned.</p>
        </div>
        <div className="card feature" style={{ '--k': 'var(--cloud)' } as React.CSSProperties}>
          <div className="ficon"><Mask /></div>
          <h3>Mask, then use the cloud</h3>
          <p>When a job needs a bigger model (long reports, Kinyarwanda or Kiswahili translation), personal values become placeholders like <code>[PERSON_1]</code> before anything leaves the device.</p>
        </div>
        <div className="card feature" style={{ '--k': 'var(--held)' } as React.CSSProperties}>
          <div className="ficon"><Ledger /></div>
          <h3>Restore and prove it</h3>
          <p>Answers are re-identified locally, and every request gets a privacy receipt that shows where it ran and what was protected, synced to a private Firestore ledger.</p>
        </div>
      </div>

      <div className="prose">
        <h2>How each request is routed</h2>
        <div className="card table-wrap">
          <table className="matrix">
            <thead>
              <tr><th>Situation</th><th>Route</th><th>Firebase AI Logic mode</th></tr>
            </thead>
            <tbody>
              <tr><td>Personal data found, fits on device</td><td>Stays on this device</td><td><code>ONLY_ON_DEVICE</code>: no cloud fallback, ever</td></tr>
              <tr><td>No personal data</td><td>Hybrid</td><td><code>PREFER_ON_DEVICE</code>: free and fast locally, cloud if Nano is missing</td></tr>
              <tr><td>Personal data, but too long, cloud-only language, or no Nano</td><td>Masked cloud</td><td><code>PREFER_IN_CLOUD</code> on masked text: safe even if it falls back</td></tr>
              <tr><td>Private mode + highly sensitive, or a photo that would leave the device</td><td>Held for consent</td><td>Nothing is sent until you confirm</td></tr>
              <tr><td>Offline</td><td>On device</td><td>Gemini Nano keeps working without a connection</td></tr>
            </tbody>
          </table>
        </div>

        <h2>Built on Firebase</h2>
        <ul>
          <li><strong>Firebase AI Logic</strong>: one SDK for Gemini Nano on device and Gemini in the cloud, with <code>inferenceSource</code> reported for every response.</li>
          <li><strong>App Check</strong>: protects the Gemini API from abuse (reCAPTCHA in production, debug tokens in development).</li>
          <li><strong>Authentication</strong>: anonymous sign-in gives every browser a private ledger without collecting any identity.</li>
          <li><strong>Firestore</strong>: stores privacy receipts (metadata only) under owner-only security rules.</li>
          <li><strong>Remote Config</strong>: tunes the cloud model, on-device token budget, default privacy mode and feature flags without redeploying.</li>
        </ul>

        <h2>Get the on-device model</h2>
        <p>
          Use Chrome on desktop (version 139 or later). Enable <code>chrome://flags/#prompt-api-for-gemini-nano-multimodal-input</code>,
          restart Chrome, then click <strong>Enable on-device AI</strong> in the header. Without Nano, Kinga still protects you: the
          local rules mask data before any cloud call.
        </p>

        <h2>Limits we are honest about</h2>
        <ul>
          <li>Automatic detection can miss things. You can review every highlighted value and protect or release it before running.</li>
          <li>Masking hides direct identifiers, but the remaining context can still be revealing. Private mode asks before highly sensitive text goes anywhere.</li>
          <li>Kinga is an assistant, not legal or medical advice.</li>
        </ul>
        <p className="card-sub" style={{ marginTop: 24 }}><Cloud width={14} style={{ verticalAlign: '-2px' }} /> Sample documents are fictional.</p>
      </div>
    </div>
  );
}
