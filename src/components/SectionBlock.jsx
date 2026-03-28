import LineEditor from './LineEditor.jsx';

const SECTION_TYPES = ['intro', 'verse', 'pre-chorus', 'chorus', 'bridge', 'outro', 'instrumental'];

// data-type attribute drives the colour via CSS


function newLine() {
  return { id: crypto.randomUUID(), chords: '', lyrics: '' };
}

export default function SectionBlock({ section, onUpdate, onDelete, onMoveUp, onMoveDown, isFirst, isLast, onSplitAt, onMergeBelow, dragHandleProps }) {
  function updateLine(lineId, changes) {
    onUpdate({
      lines: section.lines.map(l => l.id === lineId ? { ...l, ...changes } : l),
    });
  }

  function deleteLine(lineId) {
    if (section.lines.length === 1) return; // keep at least one line
    onUpdate({ lines: section.lines.filter(l => l.id !== lineId) });
  }

  function addLineAfter(lineId) {
    const idx = section.lines.findIndex(l => l.id === lineId);
    const next = [...section.lines];
    next.splice(idx + 1, 0, newLine());
    onUpdate({ lines: next });
  }

  function addLine() {
    onUpdate({ lines: [...section.lines, newLine()] });
  }

  function snapshotLine(lineId) {
    const line = section.lines.find(l => l.id === lineId);
    if (!line || (!line.chords && !line.lyrics)) return;
    const entry = { chords: line.chords, lyrics: line.lyrics, ts: Date.now() };
    const history = [entry, ...(line.history || [])].slice(0, 20);
    onUpdate({ lines: section.lines.map(l => l.id === lineId ? { ...l, history } : l) });
  }

  return (
    <div className="section-block" data-type={section.type}>
      <div className="section-header">
        <span className="drag-handle" {...dragHandleProps} title="Drag to merge into another section">⠿</span>
        <select
          className="section-type-select"
          value={section.type}
          onChange={e => {
            const type = e.target.value;
            const num = section.label.match(/\d+/)?.[0] || '';
            const label = num
              ? `${type.charAt(0).toUpperCase() + type.slice(1)} ${num}`
              : type.charAt(0).toUpperCase() + type.slice(1);
            onUpdate({ type, label });
          }}
        >
          {SECTION_TYPES.map(t => (
            <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
          ))}
        </select>
        <input
          className="section-label-input"
          value={section.label}
          onChange={e => onUpdate({ label: e.target.value })}
          placeholder="Section name"
        />
        <div className="section-controls">
          {onMergeBelow && (
            <button className="btn-icon" onClick={onMergeBelow} title="Merge with section below">⊕</button>
          )}
          <button className="btn-icon" onClick={onMoveUp} disabled={isFirst} title="Move up">↑</button>
          <button className="btn-icon" onClick={onMoveDown} disabled={isLast} title="Move down">↓</button>
          <button className="btn-icon btn-danger" onClick={onDelete} title="Delete section">×</button>
        </div>
      </div>

      <div className="section-lines">
        {section.lines.map((line, idx) => (
          <LineEditor
            key={line.id}
            line={line}
            lineNumber={idx + 1}
            onChange={changes => updateLine(line.id, changes)}
            onDelete={() => deleteLine(line.id)}
            onAddBelow={() => addLineAfter(line.id)}
            onSplitHere={idx > 0 && onSplitAt ? () => onSplitAt(line.id) : null}
            isInstrumental={section.type === 'instrumental'}
            onSnapshot={() => snapshotLine(line.id)}
            onRestore={v => { snapshotLine(line.id); updateLine(line.id, { chords: v.chords, lyrics: v.lyrics }); }}
          />
        ))}
      </div>

      <button className="btn-add-line" onClick={addLine}>+ line</button>
    </div>
  );
}
