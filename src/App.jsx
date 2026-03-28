import { useState } from 'react';
import Settings from './components/Settings.jsx';
import Library from './components/Library.jsx';
import SongEditor from './components/SongEditor.jsx';
import { useStorage } from './hooks/useStorage.js';

function loadSettings() {
  return { claudeKey: localStorage.getItem('sw_claude_key') || '' };
}

export default function App() {
  const [settings, setSettings] = useState(loadSettings);
  const [view, setView] = useState('library');
  const [currentSongId, setCurrentSongId] = useState(null);

  const { folder, songs, loading, error, pickFolder, loadSong, saveSong, deleteSong } = useStorage();

  function handleSettingsSave(newSettings) {
    localStorage.setItem('sw_claude_key', newSettings.claudeKey);
    setSettings(newSettings);
    setView('library');
  }

  async function handleOpenSong(id) {
    setCurrentSongId(id);
    setView('editor');
  }

  async function handleCreateSong(song) {
    const saved = await saveSong(song);
    setCurrentSongId(saved.id);
    setView('editor');
  }

  async function handleDeleteSong(id) {
    if (!window.confirm('Delete this song?')) return;
    await deleteSong(id);
    setView('library');
    setCurrentSongId(null);
  }

  if (view === 'settings') {
    return (
      <Settings
        current={settings}
        onSave={handleSettingsSave}
        onBack={() => setView('library')}
      />
    );
  }

  if (view === 'editor' && currentSongId) {
    return (
      <SongEditor
        songId={currentSongId}
        loadSong={loadSong}
        saveSong={saveSong}
        folder={folder}
        claudeApiKey={settings.claudeKey}
        onBack={() => setView('library')}
        onDelete={handleDeleteSong}
      />
    );
  }

  return (
    <Library
      songs={songs}
      loading={loading}
      error={error}
      folder={folder}
      onPickFolder={pickFolder}
      onOpen={handleOpenSong}
      onCreate={handleCreateSong}
      onSettings={() => setView('settings')}
    />
  );
}
