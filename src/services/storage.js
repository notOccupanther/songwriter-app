// File System Access API — writes directly to a local folder (e.g. ~/OneDrive/SongWriter)
// No OAuth needed. The OneDrive desktop client handles syncing.

// ── IndexedDB helpers (persist the folder handle across sessions) ─────────────

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('songwriter', 1);
    req.onupgradeneeded = e => e.target.result.createObjectStore('kv');
    req.onsuccess = e => resolve(e.target.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction('kv', 'readonly').objectStore('kv').get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction('kv', 'readwrite').objectStore('kv').put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function idbDel(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction('kv', 'readwrite').objectStore('kv').delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ── Folder handle ─────────────────────────────────────────────────────────────

export async function getSavedFolder() {
  const handle = await idbGet('folder');
  if (!handle) return null;
  // Check (and prompt for) permission
  let perm = await handle.queryPermission({ mode: 'readwrite' });
  if (perm === 'prompt') perm = await handle.requestPermission({ mode: 'readwrite' });
  return perm === 'granted' ? handle : null;
}

export async function pickFolder() {
  const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
  await idbSet('folder', handle);
  return handle;
}

export async function forgetFolder() {
  await idbDel('folder');
}

// ── File helpers ──────────────────────────────────────────────────────────────

async function readJson(folder, filename) {
  try {
    const fh = await folder.getFileHandle(filename);
    const file = await fh.getFile();
    const text = await file.text();
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function writeJson(folder, filename, data) {
  const fh = await folder.getFileHandle(filename, { create: true });
  const writable = await fh.createWritable();
  await writable.write(JSON.stringify(data, null, 2));
  await writable.close();
}

async function deleteFile(folder, filename) {
  try {
    await folder.removeEntry(filename);
  } catch { /* ignore if not found */ }
}

// Get or create a 'songs' subfolder
async function getSongsFolder(folder) {
  return folder.getDirectoryHandle('songs', { create: true });
}

// ── Song index ────────────────────────────────────────────────────────────────

export async function readIndex(folder) {
  const data = await readJson(folder, 'index.json');
  return data?.songs ?? [];
}

async function writeIndex(folder, songs) {
  await writeJson(folder, 'index.json', { songs });
}

// ── Songs ─────────────────────────────────────────────────────────────────────

export async function readSong(folder, id) {
  const songsDir = await getSongsFolder(folder);
  return readJson(songsDir, `${id}.json`);
}

export async function writeSong(folder, song, currentIndex) {
  const updated = { ...song, updatedAt: new Date().toISOString() };
  const songsDir = await getSongsFolder(folder);
  await writeJson(songsDir, `${updated.id}.json`, updated);

  const entry = { id: updated.id, title: updated.title, key: updated.key, updatedAt: updated.updatedAt };
  const idx = currentIndex.findIndex(s => s.id === updated.id);
  const newIndex = idx >= 0
    ? currentIndex.map((s, i) => (i === idx ? entry : s))
    : [entry, ...currentIndex];

  await writeIndex(folder, newIndex);
  return { song: updated, index: newIndex };
}

export async function removeSong(folder, id, currentIndex) {
  const songsDir = await getSongsFolder(folder);
  await deleteFile(songsDir, `${id}.json`);
  const newIndex = currentIndex.filter(s => s.id !== id);
  await writeIndex(folder, newIndex);
  return newIndex;
}

// ── Guide tracks ──────────────────────────────────────────────────────────────

export async function saveGuideTrack(folder, songId, blob, ext) {
  const songsDir = await getSongsFolder(folder);
  const fh = await songsDir.getFileHandle(`${songId}-guide.${ext}`, { create: true });
  const writable = await fh.createWritable();
  await writable.write(blob);
  await writable.close();
}

export async function loadGuideTrackUrl(folder, songId) {
  const songsDir = await getSongsFolder(folder);
  for await (const [name, handle] of songsDir.entries()) {
    if (name.startsWith(`${songId}-guide.`) && handle.kind === 'file') {
      const file = await handle.getFile();
      return URL.createObjectURL(file);
    }
  }
  return null;
}

export async function appendChatLog(folder, songId, role, content) {
  const songsDir = await getSongsFolder(folder);
  const filename = `${songId}-chat.md`;
  // Read existing content (may not exist yet)
  let existing = '';
  try {
    const fh = await songsDir.getFileHandle(filename);
    const file = await fh.getFile();
    existing = await file.text();
  } catch { /* first entry — file doesn't exist yet */ }

  const date = new Date().toISOString().slice(0, 10);
  const label = role === 'user' ? '**You**' : '**Claude**';
  const entry = `\n${label} *(${new Date().toLocaleTimeString()})*\n${content}\n`;

  // Add date heading if this is a new day
  const dateHeading = `\n## ${date}\n`;
  const needsHeading = !existing.includes(dateHeading.trim());
  const newContent = existing + (needsHeading ? dateHeading : '') + entry;

  const fh = await songsDir.getFileHandle(filename, { create: true });
  const writable = await fh.createWritable();
  await writable.write(newContent);
  await writable.close();
}

export async function deleteGuideTrack(folder, songId) {
  const songsDir = await getSongsFolder(folder);
  for await (const [name] of songsDir.entries()) {
    if (name.startsWith(`${songId}-guide.`)) {
      await deleteFile(songsDir, name);
      return;
    }
  }
}
