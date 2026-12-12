import { useId, useRef, useState } from 'react';

const IconChevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
);

// A text box with a list of suggestions: type anything, or pick from the list.
// Keyboard: Down/Up to move through the list, Enter to pick, Escape to close.
export default function Combobox({ inputId, value, onChange, options, placeholder, invalid, emptyHint }) {
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [active, setActive] = useState(-1);

  const q = value.trim().toLowerCase();
  const matches = showAll || !q ? options : options.filter((o) => o.toLowerCase().includes(q));
  const shown = matches.slice(0, 200);

  const openList = (all) => { setShowAll(all); setActive(-1); setOpen(true); };
  const pick = (o) => { onChange(o); setOpen(false); setActive(-1); };

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) return openList(false);
      setActive((i) => Math.min(i + 1, shown.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && open && active >= 0 && shown[active]) {
      e.preventDefault();
      pick(shown[active]);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div className="combo">
      <input
        ref={inputRef}
        id={inputId}
        className="input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
        aria-invalid={invalid}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => { onChange(e.target.value); openList(false); }}
        onFocus={() => openList(false)}
        onClick={() => !open && openList(false)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <button type="button" className="combo-toggle" tabIndex={-1} aria-label="Show saved vendors"
        onMouseDown={(e) => {
          e.preventDefault();
          if (open) setOpen(false);
          else { inputRef.current.focus(); openList(true); }
        }}>
        <IconChevron />
      </button>
      {open && (
        <ul className="combo-list" id={listId} role="listbox">
          {shown.map((o, i) => (
            <li key={o} id={`${id}-${i}`} role="option" aria-selected={i === active}
              className={`${i === active ? 'active' : ''}${o === value ? ' chosen' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}
              onMouseEnter={() => setActive(i)}>
              {o}
            </li>
          ))}
          {shown.length === 0 && (
            <li className="combo-empty" role="presentation">
              {options.length === 0 ? emptyHint : 'Not on the saved list. That is fine: it will be saved as typed.'}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
