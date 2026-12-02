const STORAGE_KEY = 'tastematch_delete_tokens';

function readTokenMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveDeleteToken(shareId, deleteToken) {
  if (!shareId || !deleteToken) return;
  const map = readTokenMap();
  map[shareId] = deleteToken;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

export function getDeleteToken(shareId) {
  const map = readTokenMap();
  return map[shareId] || '';
}

export function removeDeleteToken(shareId) {
  const map = readTokenMap();
  delete map[shareId];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}
