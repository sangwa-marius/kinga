import { useRef } from 'react';
import type { Sample } from '../lib/samples';
import { estimateTokens } from '../lib/policy';
import { Image as ImageIcon, X } from './icons';

export function DocumentCard(props: {
  samples: Sample[];
  sampleId: string | null;
  onSample: (id: string) => void;
  text: string;
  onText: (t: string) => void;
  image: { file: File; url: string } | null;
  imageEnabled: boolean;
  onImage: (file: File | null) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <section className="card" aria-labelledby="doc-title">
      <div className="card-head">
        <span className="step-no">1</span>
        <h2 className="card-title" id="doc-title">Your document</h2>
        <span className="card-sub">Paste text, or try a sample</span>
      </div>
      <div className="card-body">
        <div className="samples" role="group" aria-label="Sample documents">
          {props.samples.map((s) => (
            <button key={s.id} className="sample" aria-pressed={props.sampleId === s.id} onClick={() => props.onSample(s.id)}>
              {s.title}
            </button>
          ))}
        </div>
        <label htmlFor="doc" className="sr-only">Document text</label>
        <textarea
          id="doc"
          className="doc"
          value={props.text}
          spellCheck={false}
          placeholder="Paste a letter, email, report or notes. Kinga finds the personal data before any AI sees it."
          onChange={(e) => props.onText(e.target.value)}
        />
        <div className="editor-foot">
          <span>
            {props.text.length.toLocaleString()} characters · ~{estimateTokens(props.text).toLocaleString()} tokens
          </span>
          <span className="spacer" />
          {props.imageEnabled && (
            <>
              {props.image ? (
                <span className="image-pill">
                  <img src={props.image.url} alt="Attached document" />
                  <span>{props.image.file.name.slice(0, 22)}</span>
                  <button className="btn ghost sm" aria-label="Remove image" onClick={() => props.onImage(null)}>
                    <X width={14} height={14} />
                  </button>
                </span>
              ) : (
                <button className="btn sm" onClick={() => fileRef.current?.click()}>
                  <ImageIcon width={15} height={15} /> Add photo of a document
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg"
                hidden
                onChange={(e) => {
                  props.onImage(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
