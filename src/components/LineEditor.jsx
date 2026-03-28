import { useState, useRef } from 'react';

const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const QUALITIES = [
  { value: '',      label: 'maj'   },
  { value: 'm',     label: 'm'     },
  { value: '7',     label: '7'     },
  { value: 'maj7',  label: 'maj7'  },
  { value: 'm7',    label: 'm7'    },
  { value: '6',     label: '6'     },
  { value: '9',     label: '9'     },
  { value: 'sus2',  label: 'sus2'  },
  { value: 'sus4',  label: 'sus4'  },
  { value: 'dim',   label: 'dim'   },
  { value: 'aug',   label: 'aug'   },
  { value: 'add9',  label: 'add9'  },
];

// Insert a chord string into the chord row at a given character position
function insertChordAt(chordStr, position, chord) {
  const arr = (chordStr || '').split('');
  while (arr.length < position) arr.push(' ');
  for (let i = 0; i < chord.length; i++) {
    arr[position + i] = chord[i];
  }
  if (arr[position + chord.length] && arr[position + chord.length] !== ' ') {
    arr.splice(position + chord.length, 0, ' ');
  }
  return arr.join('').trimEnd();
}

function timeAgo(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function LineEditor({ line, onChange, onDelete, onAddBelow, onSplitHere, isInstrumental, lineNumber, onSnapshot, onRestore }) {
  const [editing, setEditing] = useState(!line.lyrics && !line.chords);
  const [selectedRoot, setSelectedRoot] = useState(null);
  const [lyricCursor, setLyricCursor] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const lyricsRef = useRef(null);

  function captureCursor() {
    setLyricCursor(lyricsRef.current?.selectionStart ?? 0);
  }

  function handleBlur(e) {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setEditing(false);
    setSelectedRoot(null);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      setEditing(false);
      setSelectedRoot(null);
      onAddBelow?.();
    }
    if (e.key === 'Escape') { setEditing(false); setSelectedRoot(null); }
  }

  function handleRootClick(root) {
    captureCursor();
    setSelectedRoot(prev => prev === root ? null : root);
  }

  function handleQualityClick(quality) {
    if (!selectedRoot) return;
    const chord = selectedRoot + quality;
    if (isInstrumental) {
      const existing = (line.chords || '').trimEnd();
      onChange({ chords: existing ? existing + '  ' + chord : chord });
    } else {
      onChange({ chords: insertChordAt(line.chords, lyricCursor, chord) });
      lyricsRef.current?.focus();
    }
    setSelectedRoot(null);
  }

  function enterEdit() {
    onSnapshot?.();
    setShowHistory(false);
    setEditing(true);
  }

  if (editing) {
    return (
      <div className="line-edit" onBlur={handleBlur}>
        <input
          className="line-input chord-input"
          value={line.chords}
          onChange={e => onChange({ chords: e.target.value })}
          onKeyDown={handleKeyDown}
          placeholder="chords (or use picker below)"
          spellCheck={false}
        />

        {!isInstrumental && (
          <input
            ref={lyricsRef}
            className="line-input lyric-input"
            value={line.lyrics}
            onChange={e => onChange({ lyrics: e.target.value })}
            onKeyDown={handleKeyDown}
            onClick={captureCursor}
            onKeyUp={captureCursor}
            placeholder="lyrics"
            autoFocus
          />
        )}

        <div className="chord-picker">
          <div className="chord-picker-hint">
            {selectedRoot
              ? <>Pick quality for <strong>{selectedRoot}</strong></>
              : isInstrumental
                ? 'Pick chords to add to this bar'
                : 'Place cursor in lyrics, then pick a chord root'}
          </div>

          <div className="chord-picker-roots">
            {ROOTS.map(r => (
              <button
                key={r}
                className={`chord-btn chord-btn-root ${selectedRoot === r ? 'chord-btn--active' : ''}`}
                onClick={() => handleRootClick(r)}
                tabIndex={-1}
              >
                {r}
              </button>
            ))}
          </div>

          {selectedRoot && (
            <div className="chord-picker-qualities">
              {QUALITIES.map(q => (
                <button
                  key={q.value}
                  className="chord-btn chord-btn-quality"
                  onClick={() => handleQualityClick(q.value)}
                  tabIndex={-1}
                >
                  {selectedRoot}{q.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="line-edit-actions">
          <button className="btn-micro" onClick={() => { setEditing(false); setSelectedRoot(null); }}>done</button>
          <button className="btn-micro btn-danger" onClick={onDelete}>×</button>
        </div>
      </div>
    );
  }

  const hasContent = line.chords || line.lyrics;
  const hasHistory = (line.history?.length ?? 0) > 0;

  return (
    <div className="line-display-wrapper">
      {onSplitHere && (
        <button
          className="btn-split-here"
          onClick={e => { e.stopPropagation(); onSplitHere(); }}
          title="Split section here — lines from this point become a new section"
        >
          ✂ split here
        </button>
      )}

      <div className="line-row">
        <span className="line-number">L{lineNumber}</span>

        <div
          className={`line-display ${!hasContent ? 'line-empty' : ''}`}
          onClick={enterEdit}
          title="Click to edit"
        >
          {line.chords && <div className="line-chords">{line.chords}</div>}
          {!isInstrumental && (
            <div className="line-lyrics">{line.lyrics || <span className="placeholder">empty line</span>}</div>
          )}
        </div>

        {hasHistory && (
          <button
            className={`btn-history ${showHistory ? 'btn-history--active' : ''}`}
            onClick={e => { e.stopPropagation(); setShowHistory(v => !v); }}
            title="Version history"
          >
            🕐
          </button>
        )}
      </div>

      {showHistory && (
        <div className="history-dropdown">
          <div className="history-dropdown-header">
            <span>Version history</span>
            <button className="btn-micro" onClick={() => setShowHistory(false)}>×</button>
          </div>
          {line.history.map((v, i) => (
            <div key={v.ts ?? i} className="history-entry">
              <div className="history-entry-meta">
                <span className="history-time">{timeAgo(v.ts)}</span>
                {v.chords && <span className="history-chords">{v.chords.slice(0, 24)}</span>}
              </div>
              <div className="history-lyrics">{(v.lyrics || '(no lyrics)').slice(0, 50)}</div>
              <button
                className="btn-micro"
                onClick={() => { onRestore?.(v); setShowHistory(false); }}
              >
                restore
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
