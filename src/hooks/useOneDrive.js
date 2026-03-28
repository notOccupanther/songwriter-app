import { useState, useEffect, useCallback } from 'react';
import * as OD from '../services/onedrive.js';

export function useOneDrive(clientId) {
  const [account, setAccount] = useState(null);
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(false);

  // Check for existing session on mount
  useEffect(() => {
    if (!clientId) { setReady(true); return; }
    OD.getAccount(clientId)
      .then(acc => { setAccount(acc); setReady(true); })
      .catch(() => setReady(true));
  }, [clientId]);

  // Load song index when signed in
  useEffect(() => {
    if (!account || !clientId) return;
    setLoading(true);
    setError(null);
    OD.fetchSongIndex(clientId)
      .then(list => { setSongs(list); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, [account, clientId]);

  const login = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const acc = await OD.login(clientId);
      setAccount(acc);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  const logout = useCallback(async () => {
    try { await OD.logout(clientId); } catch { /* ignore */ }
    setAccount(null);
    setSongs([]);
  }, [clientId]);

  const loadSong = useCallback(id => OD.fetchSong(clientId, id), [clientId]);

  const saveSong = useCallback(async (song) => {
    const { song: saved, index } = await OD.saveSong(clientId, song, songs);
    setSongs(index);
    return saved;
  }, [clientId, songs]);

  const deleteSong = useCallback(async (id) => {
    const newIndex = await OD.deleteSong(clientId, id, songs);
    setSongs(newIndex);
  }, [clientId, songs]);

  return { account, songs, loading, error, ready, login, logout, loadSong, saveSong, deleteSong };
}
