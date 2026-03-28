function newSong() {
  return {
    id: crypto.randomUUID(),
    title: 'Untitled Song',
    key: 'C',
    tempo: 120,
    sections: [
      {
        id: crypto.randomUUID(),
        type: 'verse',
        label: 'Verse 1',
        lines: [{ id: crypto.randomUUID(), chords: '', lyrics: '' }],
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export default function Library({ songs, loading, error, folder, onPickFolder, onOpen, onCreate, onSettings }) {
  async function handleNew() {
    await onCreate(newSong());
  }

  if (!folder) {
    return (
      <div className="auth-screen">
        <div className="auth-inner">
          <h1>Songwriter</h1>
          <p>Choose your OneDrive folder to store and sync your songs.</p>
          <button className="btn-primary" onClick={onPickFolder} disabled={loading}>
            Choose Folder
          </button>
          <p className="hint">Pick your OneDrive folder (or any subfolder inside it)</p>
          {error && <p className="error-text">{error}</p>}
          <button className="btn-ghost" onClick={onSettings}>Settings</button>
        </div>
      </div>
    );
  }

  return (
    <div className="library">
      <header className="library-header">
        <h1>Songs</h1>
        <div className="header-actions">
          <button className="btn-primary" onClick={handleNew}>+ New Song</button>
          <button className="btn-icon" onClick={onSettings} title="Settings">⚙</button>
        </div>
      </header>

      {error && <div className="error-banner">{error}</div>}
      {loading && <div className="loading-msg">Loading…</div>}

      {!loading && songs.length === 0 && (
        <div className="empty-state">No songs yet. Create your first one.</div>
      )}

      <ul className="song-list">
        {songs.map(s => (
          <li key={s.id} className="song-item" onClick={() => onOpen(s.id)}>
            <span className="song-item-title">{s.title || 'Untitled'}</span>
            <span className="song-item-meta">
              {s.key ? `Key of ${s.key}` : ''}
              {s.key && s.updatedAt ? ' · ' : ''}
              {s.updatedAt ? new Date(s.updatedAt).toLocaleDateString() : ''}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
