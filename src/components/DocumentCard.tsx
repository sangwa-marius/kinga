import { useRef } from 'react';
import type { Sample } from '../lib/samples';
import { estimateTokens } from '../lib/policy';
import { Image as ImageIcon, X } from './icons';

/** A photo of a (paper) document attached to the request. */
export interface DocImage {
  id: string;
  file: File;
  url: string;
}

/** Photos per request; keeps the prompt within the on-device model's context. */
export const MAX_IMAGES = 5;

export function DocumentCard(props: {
  samples: Sample[];
  sampleId: string | null;
  onSample: (id: string) => void;
  text: string;
  onText: (t: string) => void;
  images: DocImage[];
  imageEnabled: boolean;
  onAddImages: (files: File[]) => void;
  onRemoveImage: (id: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const count = props.images.length;
  const canAdd = count < MAX_IMAGES;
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
              {canAdd && (
                <button className="btn sm" onClick={() => fileRef.current?.click()}>
                  <ImageIcon width={15} height={15} />
                  {count === 0 ? 'Add photos of a document' : `Add more photos (${count}/${MAX_IMAGES})`}
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg"
                multiple
                hidden
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []).filter((f) => /^image\/(png|jpeg)$/.test(f.type));
                  if (files.length) props.onAddImages(files);
                  e.target.value = '';
                }}
              />
            </>
          )}
        </div>
        {props.imageEnabled && count > 0 && (
          <ul className="image-list" aria-label={`${count} attached photo${count === 1 ? '' : 's'}`}>
            {props.images.map((img, i) => (
              <li key={img.id} className="image-pill">
                <img src={img.url} alt={`Attached page ${i + 1}`} />
                <span title={img.file.name}>
                  {i + 1}. {img.file.name.length > 22 ? `${img.file.name.slice(0, 20)}…` : img.file.name}
                </span>
                <button className="btn ghost sm" aria-label={`Remove ${img.file.name}`} onClick={() => props.onRemoveImage(img.id)}>
                  <X width={14} height={14} />
                </button>
              </li>
            ))}
            {!canAdd && <li className="image-limit">Up to {MAX_IMAGES} photos per request</li>}
          </ul>
        )}
      </div>
    </section>
  );
}
