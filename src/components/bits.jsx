import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { statusHelp } from '../../shared/rules.js';

// A status label that explains itself on hover or keyboard focus. The tip is
// drawn on the page body, so scrolling tables cannot cut it off.
export function StatusTag({ status }) {
  const help = statusHelp(status);
  const id = useId();
  const [tip, setTip] = useState(null);

  const show = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const width = 260;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    const below = r.bottom + 8 + 90 < window.innerHeight;
    setTip({ left, width, top: below ? r.bottom + 8 : undefined, bottom: below ? undefined : window.innerHeight - r.top + 8 });
  };
  const hide = () => setTip(null);

  // The tip is placed once, so hide it if the page scrolls underneath it.
  useEffect(() => {
    if (!tip) return undefined;
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [tip]);

  return (
    <>
      <span className={`tag ${status.tone}${help ? ' has-tip' : ''}`} tabIndex={help ? 0 : undefined}
        aria-describedby={help ? id : undefined}
        onMouseEnter={help ? show : undefined} onMouseLeave={hide} onFocus={help ? show : undefined} onBlur={hide}>
        {status.label}
      </span>
      {help && (tip
        ? createPortal(<span role="tooltip" id={id} className="tip" style={tip}>{help}</span>, document.body)
        : <span id={id} className="sr-only">{help}</span>)}
    </>
  );
}

export function Switch({ on, label, onChange }) {
  return (
    <button type="button" className="switch" role="switch" aria-checked={on ? 'true' : 'false'} aria-label={label}
      onClick={(e) => { e.stopPropagation(); onChange(!on); }}>
      <span />
    </button>
  );
}

/** Note under a date: red when overdue, amber when within 30 days, grey otherwise. */
export function noteClass(status) {
  if (status.tone === 'red') return 'note-red';
  if (status.tone === 'amber') return 'note-amber';
  return 'small';
}

// The confirm panel used across the site instead of the browser's own pop-up.
// "inline" sits inside a highlighted list row; "boxed" stands on its own.
// tone "danger" is red (delete, remove); "neutral" is blue (close, reopen).
export function ConfirmPanel({ label, children, confirmText, busy, onCancel, onConfirm, boxed, tone = 'danger' }) {
  return (
    <div className={`confirm ${tone}${boxed ? ' boxed' : ''}`} role="group" aria-label={label}
      onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}>
      {children}
      <div className="actions">
        <button type="button" className="btn small" autoFocus onClick={onCancel}>Cancel</button>
        <button type="button" className={`btn small ${tone === 'danger' ? 'danger-solid' : 'primary'}`} disabled={busy} onClick={onConfirm}>{confirmText}</button>
      </div>
    </div>
  );
}
