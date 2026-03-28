import { PublicClientApplication } from '@azure/msal-browser';

const GRAPH_BASE = 'https://graph.microsoft.com/v1.0';
const APP_FOLDER = '/Apps/SongWriter';

let _msalInstance = null;
let _initializedClientId = null;

async function getMsalInstance(clientId) {
  if (_msalInstance && _initializedClientId === clientId) return _msalInstance;
  _msalInstance = new PublicClientApplication({
    auth: {
      clientId,
      authority: 'https://login.microsoftonline.com/common',
      redirectUri: window.location.origin,
    },
    cache: {
      cacheLocation: 'localStorage',
      storeAuthStateInCookie: false,
    },
  });
  await _msalInstance.initialize();
  await _msalInstance.handleRedirectPromise();
  _initializedClientId = clientId;
  return _msalInstance;
}

export async function getAccount(clientId) {
  const msal = await getMsalInstance(clientId);
  const accounts = msal.getAllAccounts();
  return accounts[0] || null;
}

export async function login(clientId) {
  const msal = await getMsalInstance(clientId);
  const result = await msal.loginPopup({
    scopes: ['Files.ReadWrite', 'User.Read'],
  });
  return result.account;
}

export async function logout(clientId) {
  const msal = await getMsalInstance(clientId);
  const accounts = msal.getAllAccounts();
  if (accounts.length) {
    await msal.logoutPopup({ account: accounts[0] });
  }
}

async function getToken(clientId) {
  const msal = await getMsalInstance(clientId);
  const accounts = msal.getAllAccounts();
  if (!accounts.length) throw new Error('Not signed in');
  const result = await msal.acquireTokenSilent({
    scopes: ['Files.ReadWrite'],
    account: accounts[0],
  });
  return result.accessToken;
}

async function graphGet(clientId, path) {
  const token = await getToken(clientId);
  const res = await fetch(`${GRAPH_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`OneDrive error ${res.status}`);
  return res.json();
}

async function graphPutJson(clientId, path, data) {
  const token = await getToken(clientId);
  const res = await fetch(`${GRAPH_BASE}${path}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`OneDrive write error ${res.status}`);
  return res.json();
}

async function graphDelete(clientId, path) {
  const token = await getToken(clientId);
  const res = await fetch(`${GRAPH_BASE}${path}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) throw new Error(`OneDrive delete error ${res.status}`);
}

// ── Index (list of all songs) ─────────────────────────────────────────────────

export async function fetchSongIndex(clientId) {
  const data = await graphGet(clientId, `/me/drive/root:${APP_FOLDER}/index.json:/content`);
  return data?.songs ?? [];
}

async function writeSongIndex(clientId, songs) {
  await graphPutJson(clientId, `/me/drive/root:${APP_FOLDER}/index.json:/content`, { songs });
}

// ── Songs ─────────────────────────────────────────────────────────────────────

export async function fetchSong(clientId, id) {
  return graphGet(clientId, `/me/drive/root:${APP_FOLDER}/songs/${id}.json:/content`);
}

export async function saveSong(clientId, song, currentIndex) {
  const updated = { ...song, updatedAt: new Date().toISOString() };
  await graphPutJson(clientId, `/me/drive/root:${APP_FOLDER}/songs/${song.id}.json:/content`, updated);

  const entry = { id: song.id, title: song.title, key: song.key, updatedAt: updated.updatedAt };
  const idx = currentIndex.findIndex(s => s.id === song.id);
  const newIndex = idx >= 0
    ? currentIndex.map((s, i) => (i === idx ? entry : s))
    : [entry, ...currentIndex];

  await writeSongIndex(clientId, newIndex);
  return { song: updated, index: newIndex };
}

export async function deleteSong(clientId, id, currentIndex) {
  await graphDelete(clientId, `/me/drive/root:${APP_FOLDER}/songs/${id}.json`);
  const newIndex = currentIndex.filter(s => s.id !== id);
  await writeSongIndex(clientId, newIndex);
  return newIndex;
}
