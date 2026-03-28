import { useState, useEffect, useCallback, useRef } from 'react';
import SectionBlock from './SectionBlock.jsx';
import ChatPanel from './ChatPanel.jsx';
import GuideTrack from './GuideTrack.jsx';
import { useSpeech } from '../hooks/useSpeech.js';
import { parseVoiceInput } from '../services/claude.js';

const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
               'Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'A#m', 'Bm'];

function newSection(type = 'verse', index = 1) {
  const label = `${type.charAt(0).toUpperCase() + type.slice(1)} ${index}`;
  return {
    id: crypto.randomUUID(),
    type,
    label,
    lines: [{ id: crypto.randomUUID(), chords: '', lyrics: '' }],
  };
}

export default function SongEditor({ songId, loadSong, saveSong, folder, claudeApiKey, onBack, onDelete }) {
  const [song, setSong] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [voiceTargetSection, setVoiceTargetSection] = useState(null);
  const [voiceParsing, setVoiceParsing] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [dropTargetId, setDropTargetId] = useState(null);
  const { isListening, interimText, error: voiceError, clearError: clearVoiceError, supported, start, stop } = useSpeech();
  const autosaveTimer = useRef(null);

  useEffect(() => {
    setLoading(true);
    loadSong(songId)
      .then(s => { setSong(s); setLoading(false); })
      .catch(() => setLoading(false));
  }, [songId, loadSong]);

  // Autosave 2 seconds after last change
  useEffect(() => {
    if (!dirty || !song) return;
    clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(async () => {
      try {
        const saved = await saveSong(song);
        setSong(saved);
        setDirty(false);
      } catch {
        // silent — manual Save button still available
      }
    }, 2000);
    return () => clearTimeout(autosaveTimer.current);
  }, [song, dirty, saveSong]);

  function update(changes) {
    setSong(s => ({ ...s, ...changes }));
    setDirty(true);
  }

  function updateSection(sectionId, changes) {
    setSong(s => ({
      ...s,
      sections: s.sections.map(sec =>
        sec.id === sectionId ? { ...sec, ...changes } : sec
      ),
    }));
    setDirty(true);
  }

  function deleteSection(sectionId) {
    setSong(s => ({ ...s, sections: s.sections.filter(sec => sec.id !== sectionId) }));
    setDirty(true);
  }

  function moveSection(sectionId, dir) {
    setSong(s => {
      const idx = s.sections.findIndex(sec => sec.id === sectionId);
      const next = [...s.sections];
      const swap = idx + dir;
      if (swap < 0 || swap >= next.length) return s;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return { ...s, sections: next };
    });
    setDirty(true);
  }

  function splitSection(sectionId, lineId) {
    setSong(s => {
      const secIdx = s.sections.findIndex(sec => sec.id === sectionId);
      if (secIdx < 0) return s;
      const sec = s.sections[secIdx];
      const lineIdx = sec.lines.findIndex(l => l.id === lineId);
      if (lineIdx <= 0) return s;

      const keepLines = sec.lines.slice(0, lineIdx);
      const splitLines = sec.lines.slice(lineIdx);

      const newSec = {
        id: crypto.randomUUID(),
        type: 'pre-chorus',
        label: 'Pre-Chorus',
        lines: splitLines,
      };

      const sections = [...s.sections];
      sections[secIdx] = { ...sec, lines: keepLines };
      sections.splice(secIdx + 1, 0, newSec);
      return { ...s, sections };
    });
    setDirty(true);
  }

  function mergeSections(sectionId) {
    setSong(s => {
      const idx = s.sections.findIndex(sec => sec.id === sectionId);
      if (idx < 0 || idx >= s.sections.length - 1) return s;
      const curr = s.sections[idx];
      const next = s.sections[idx + 1];
      const merged = { ...curr, lines: [...curr.lines, ...next.lines] };
      const sections = [...s.sections];
      sections.splice(idx, 2, merged);
      return { ...s, sections };
    });
    setDirty(true);
  }

  function dropMerge(draggedId, targetId) {
    if (draggedId === targetId) return;
    setSong(s => {
      const dragged = s.sections.find(sec => sec.id === draggedId);
      const target  = s.sections.find(sec => sec.id === targetId);
      if (!dragged || !target) return s;
      // Target keeps its lines on top; dragged lines go underneath
      const merged = { ...target, lines: [...target.lines, ...dragged.lines] };
      return {
        ...s,
        sections: s.sections
          .filter(sec => sec.id !== draggedId)
          .map(sec => sec.id === targetId ? merged : sec),
      };
    });
    setDirty(true);
  }

  function addSection() {
    const verseCount = song.sections.filter(s => s.type === 'verse').length;
    setSong(s => ({ ...s, sections: [...s.sections, newSection('verse', verseCount + 1)] }));
    setDirty(true);
  }

  async function handleSave() {
    setSaving(true); setSaveError(null);
    try {
      const saved = await saveSong(song);
      setSong(saved);
      setDirty(false);
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleVoiceForSection(sectionId) {
    if (isListening) { stop(); return; }
    setVoiceTargetSection(sectionId);
    start(async (transcript) => {
      setVoiceParsing(true);
      let lines = null;
      if (claudeApiKey) {
        const parsed = await parseVoiceInput(claudeApiKey, transcript);
        lines = parsed?.lines?.map(l => ({ id: crypto.randomUUID(), ...l }));
      }
      if (!lines) {
        lines = [{ id: crypto.randomUUID(), chords: '', lyrics: transcript }];
      }
      setSong(s => ({
        ...s,
        sections: s.sections.map(sec =>
          sec.id === sectionId
            ? { ...sec, lines: [...sec.lines.filter(l => l.chords || l.lyrics), ...lines] }
            : sec
        ),
      }));
      setDirty(true);
      setVoiceParsing(false);
      setVoiceTargetSection(null);
    });
  }

  if (loading) return <div className="loading-msg">Loading song…</div>;
  if (!song) return <div className="error-text">Song not found.</div>;

  return (
    <div className="editor-layout">
      {/* ── Left: song editor ── */}
      <div className="editor-main">
        <div className="editor-topbar">
          <button className="btn-ghost" onClick={onBack}>← Songs</button>
          <div className="editor-topbar-right">
            {dirty && <span className="unsaved-dot" title="Autosaving in 2s…" />}
            <button className="btn-primary" onClick={handleSave} disabled={saving || !dirty}>
              {saving ? 'Saving…' : dirty ? 'Save now' : 'Saved'}
            </button>
            <button className="btn-ghost btn-danger" onClick={() => onDelete(song.id)} title="Delete song">
              Delete
            </button>
          </div>
        </div>

        {saveError && <div className="error-banner">{saveError}</div>}
        {voiceError && (
          <div className="error-banner error-banner--dismissible">
            🎤 {voiceError}
            <button className="btn-micro" onClick={clearVoiceError}>×</button>
          </div>
        )}

        <div className="song-meta">
          <input
            className="song-title-input"
            value={song.title}
            onChange={e => update({ title: e.target.value })}
            placeholder="Song title"
          />
          <div className="song-meta-row">
            <label>
              Key
              <select value={song.key} onChange={e => update({ key: e.target.value })}>
                {KEYS.map(k => <option key={k}>{k}</option>)}
              </select>
            </label>
            <label>
              Tempo
              <input
                type="number"
                value={song.tempo}
                onChange={e => update({ tempo: Number(e.target.value) })}
                min={40} max={240}
              />
              <span className="unit">bpm</span>
            </label>
          </div>
        </div>

        <GuideTrack folder={folder} songId={song.id} />

        <div className="sections">
          {song.sections.map((section, i) => (
            <div
              key={section.id}
              className={`section-wrapper ${dragId === section.id ? 'section-dragging' : ''} ${dropTargetId === section.id && dragId !== null && dragId !== section.id ? 'section-drop-target' : ''}`}
              onDragOver={e => { e.preventDefault(); setDropTargetId(section.id); }}
              onDragLeave={() => setDropTargetId(null)}
              onDrop={e => { e.preventDefault(); dropMerge(dragId, section.id); setDragId(null); setDropTargetId(null); }}
            >
              <SectionBlock
                section={section}
                onUpdate={changes => updateSection(section.id, changes)}
                onDelete={() => deleteSection(section.id)}
                onMoveUp={() => moveSection(section.id, -1)}
                onMoveDown={() => moveSection(section.id, 1)}
                isFirst={i === 0}
                isLast={i === song.sections.length - 1}
                onSplitAt={lineId => splitSection(section.id, lineId)}
                onMergeBelow={i < song.sections.length - 1 ? () => mergeSections(section.id) : null}
                dragHandleProps={{
                  draggable: true,
                  onDragStart: () => setDragId(section.id),
                  onDragEnd: () => { setDragId(null); setDropTargetId(null); },
                }}
              />
              {supported && (
                <button
                  className={`btn-voice-section ${isListening && voiceTargetSection === section.id ? 'btn-voice--active' : ''}`}
                  onClick={() => handleVoiceForSection(section.id)}
                  title="Speak a line into this section"
                  disabled={voiceParsing}
                >
                  {voiceParsing && voiceTargetSection === section.id ? '…' :
                   isListening && voiceTargetSection === section.id ? '⏹ stop' : '🎤 speak line'}
                </button>
              )}
              {isListening && voiceTargetSection === section.id && interimText && (
                <div className="voice-interim">{interimText}</div>
              )}
            </div>
          ))}
        </div>

        <button className="btn-add-section" onClick={addSection}>+ Add section</button>
      </div>

      {/* ── Right: chat ── */}
      <ChatPanel
        song={song}
        apiKey={claudeApiKey}
        folder={folder}
        chatHistory={song.chatHistory}
        onChatUpdate={history => { setSong(s => ({ ...s, chatHistory: history })); setDirty(true); }}
      />
    </div>
  );
}
