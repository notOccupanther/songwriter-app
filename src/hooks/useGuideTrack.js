import { useState, useRef, useEffect } from 'react';
import { saveGuideTrack, loadGuideTrackUrl, deleteGuideTrack } from '../services/storage.js';

function getSupportedMime() {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  for (const t of types) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return '';
}

function mimeToExt(mime) {
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('mp4'))  return 'mp4';
  if (mime.includes('ogg'))  return 'ogg';
  return 'audio';
}

export function useGuideTrack(folder, songId) {
  const [status, setStatus] = useState('idle'); // idle | recording | has-track
  const [trackUrl, setTrackUrl] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState(null);

  const recorderRef = useRef(null);
  const chunksRef   = useRef([]);
  const timerRef    = useRef(null);
  const audioRef    = useRef(new Audio());

  // Load existing track on mount / when folder+songId change
  useEffect(() => {
    if (!folder || !songId) return;
    let cancelled = false;
    loadGuideTrackUrl(folder, songId).then(url => {
      if (cancelled) return;
      if (url) { setTrackUrl(url); setStatus('has-track'); }
      else      { setTrackUrl(null); setStatus('idle'); }
    });
    return () => { cancelled = true; };
  }, [folder, songId]);

  // Keep audio element src in sync
  useEffect(() => {
    audioRef.current.src = trackUrl || '';
  }, [trackUrl]);

  async function record() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = getSupportedMime();
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
      chunksRef.current = [];
      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        clearInterval(timerRef.current);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mime });
        const ext  = mimeToExt(recorder.mimeType || mime);
        try {
          await saveGuideTrack(folder, songId, blob, ext);
          const url = URL.createObjectURL(blob);
          setTrackUrl(url);
          setStatus('has-track');
        } catch (e) {
          setError('Could not save recording: ' + e.message);
          setStatus('idle');
        }
      };
      recorder.start();
      recorderRef.current = recorder;
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed(s => s + 1), 1000);
      setStatus('recording');
    } catch (e) {
      setError(e.name === 'NotAllowedError' ? 'Microphone permission denied' : e.message);
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
  }

  async function upload(file) {
    setError(null);
    const ext = file.name.split('.').pop().toLowerCase() || 'audio';
    try {
      await saveGuideTrack(folder, songId, file, ext);
      const url = URL.createObjectURL(file);
      setTrackUrl(url);
      setStatus('has-track');
    } catch (e) {
      setError('Could not save file: ' + e.message);
    }
  }

  function play() {
    audioRef.current.play();
  }

  function pause() {
    audioRef.current.pause();
  }

  async function remove() {
    audioRef.current.pause();
    audioRef.current.src = '';
    if (trackUrl) URL.revokeObjectURL(trackUrl);
    setTrackUrl(null);
    setStatus('idle');
    try { await deleteGuideTrack(folder, songId); } catch { /* ignore */ }
  }

  return { status, elapsed, error, record, stopRecording, upload, play, pause, remove, audioRef };
}
