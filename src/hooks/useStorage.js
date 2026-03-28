import { useState, useEffect, useCallback } from 'react';
import * as Storage from '../services/storage.js';

export function useStorage() {
  const [folder, setFolder] = useState(null);
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Restore saved folder handle on mount
  useEffect(() => {
    Storage.getSavedFolder()
      .then(async (handle) => {
        if (handle) {
          setFolder(handle);
          const list = await Storage.readIndex(handle);
          setSongs(list);
        }
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const pickFolder = useCallback(async () => {
    setError(null);
    try {
      const handle = await Storage.pickFolder();
      setFolder(handle);
      const list = await Storage.readIndex(handle);
      setSongs(list);
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message);
    }
  }, []);

  const disconnect = useCallback(async () => {
    await Storage.forgetFolder();
    setFolder(null);
    setSongs([]);
  }, []);

  const loadSong = useCallback((id) => {
    if (!folder) throw new Error('No folder selected');
    return Storage.readSong(folder, id);
  }, [folder]);

  const saveSong = useCallback(async (song) => {
    if (!folder) throw new Error('No folder selected');
    const { song: saved, index } = await Storage.writeSong(folder, song, songs);
    setSongs(index);
    return saved;
  }, [folder, songs]);

  const deleteSong = useCallback(async (id) => {
    if (!folder) throw new Error('No folder selected');
    const newIndex = await Storage.removeSong(folder, id, songs);
    setSongs(newIndex);
  }, [folder, songs]);

  return {
    folder,
    songs,
    loading,
    error,
    pickFolder,
    disconnect,
    loadSong,
    saveSong,
    deleteSong,
  };
}
