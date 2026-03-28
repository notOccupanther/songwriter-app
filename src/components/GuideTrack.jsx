import { useRef, useState, useEffect } from 'react';
import { useGuideTrack } from '../hooks/useGuideTrack.js';

function fmt(s) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export default function GuideTrack({ folder, songId }) {
  const { status, elapsed, error, record, stopRecording, upload, play, pause, remove, audioRef } = useGuideTrack(folder, songId);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const audio = audioRef.current;
    const onPlay    = () => setPlaying(true);
    const onPause   = () => setPlaying(false);
    const onEnded   = () => { setPlaying(false); setCurrentTime(0); };
    const onMeta    = () => setDuration(Math.round(audio.duration) || 0);
    const onTime    = () => setCurrentTime(Math.round(audio.currentTime));

    audio.addEventListener('play',           onPlay);
    audio.addEventListener('pause',          onPause);
    audio.addEventListener('ended',          onEnded);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('timeupdate',     onTime);
    return () => {
      audio.removeEventListener('play',           onPlay);
      audio.removeEventListener('pause',          onPause);
      audio.removeEventListener('ended',          onEnded);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('timeupdate',     onTime);
    };
  }, [audioRef]);

  if (!folder) return null;

  return (
    <div className="guide-track">
      <span className="guide-track-label">Guide track</span>

      {status === 'idle' && (
        <>
          <button className="guide-track-btn guide-track-btn--record" onClick={record}>
            ⏺ Record
          </button>
          <button className="guide-track-btn" onClick={() => fileInputRef.current?.click()}>
            ⬆ Upload
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            style={{ display: 'none' }}
            onChange={e => { if (e.target.files[0]) upload(e.target.files[0]); e.target.value = ''; }}
          />
        </>
      )}

      {status === 'recording' && (
        <>
          <span className="guide-track-timer recording-pulse">{fmt(elapsed)}</span>
          <button className="guide-track-btn guide-track-btn--stop" onClick={stopRecording}>
            ⏹ Stop
          </button>
        </>
      )}

      {status === 'has-track' && (
        <>
          <button className="guide-track-btn" onClick={playing ? pause : play}>
            {playing ? '⏸' : '▶'} {playing ? 'Pause' : 'Play'}
          </button>
          <span className="guide-track-timer">
            {fmt(currentTime)}{duration ? ` / ${fmt(duration)}` : ''}
          </span>
          <button className="guide-track-btn guide-track-btn--delete" onClick={remove} title="Remove guide track">
            ✕
          </button>
        </>
      )}

      {error && <span className="guide-track-error">{error}</span>}
    </div>
  );
}
