const HOST_KEY = 'tasteparty_host_tokens';
const MEMBER_KEY = 'tasteparty_member_tokens';

function readMap(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeMap(key, map) {
  localStorage.setItem(key, JSON.stringify(map));
}

export function saveHostToken(code, hostToken) {
  if (!code || !hostToken) return;
  const map = readMap(HOST_KEY);
  map[code.toUpperCase()] = hostToken;
  writeMap(HOST_KEY, map);
}

export function getHostToken(code) {
  if (!code) return '';
  return readMap(HOST_KEY)[code.toUpperCase()] || '';
}

export function removeHostToken(code) {
  if (!code) return;
  const map = readMap(HOST_KEY);
  delete map[code.toUpperCase()];
  writeMap(HOST_KEY, map);
}

export function saveRoomMember(code, data) {
  if (!code || !data?.memberId || !data?.memberToken) return;
  const map = readMap(MEMBER_KEY);
  map[code.toUpperCase()] = {
    memberId: data.memberId,
    memberToken: data.memberToken,
  };
  writeMap(MEMBER_KEY, map);
}

export function getRoomMember(code) {
  if (!code) return null;
  return readMap(MEMBER_KEY)[code.toUpperCase()] || null;
}

export function removeRoomMember(code) {
  if (!code) return;
  const map = readMap(MEMBER_KEY);
  delete map[code.toUpperCase()];
  writeMap(MEMBER_KEY, map);
}
