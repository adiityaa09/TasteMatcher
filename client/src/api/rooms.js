import { API_URL } from './config';
import { getHostToken, getRoomMember } from '../utils/roomTokens';

async function parseJsonOrThrow(response, fallbackMsg) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || fallbackMsg);
  }
  return data;
}

export async function createRoom(name) {
  const response = await fetch(`${API_URL}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  return parseJsonOrThrow(response, 'Failed to create room.');
}

export async function fetchRoom(code) {
  const hostToken = getHostToken(code);
  const member = getRoomMember(code);

  const headers = {};
  if (hostToken) headers['x-host-token'] = hostToken;
  if (member?.memberToken) headers['x-member-token'] = member.memberToken;

  const response = await fetch(`${API_URL}/api/rooms/${encodeURIComponent(code)}`, { headers });
  return parseJsonOrThrow(response, 'Could not load room.');
}

export async function removeRoomMemberApi(code, memberId) {
  const hostToken = getHostToken(code);
  const member = getRoomMember(code);

  const headers = {};
  if (hostToken) headers['x-host-token'] = hostToken;
  if (member?.memberToken) headers['x-member-token'] = member.memberToken;

  const response = await fetch(
    `${API_URL}/api/rooms/${encodeURIComponent(code)}/members/${encodeURIComponent(memberId)}`,
    { method: 'DELETE', headers }
  );
  return parseJsonOrThrow(response, 'Failed to remove member.');
}

export async function deleteRoomApi(code) {
  const hostToken = getHostToken(code);
  const response = await fetch(`${API_URL}/api/rooms/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    headers: { 'x-host-token': hostToken },
  });
  return parseJsonOrThrow(response, 'Failed to delete room.');
}

export async function saveTier2StatsApi(code, memberId, aggregates) {
  const member = getRoomMember(code);
  const response = await fetch(
    `${API_URL}/api/rooms/${encodeURIComponent(code)}/members/${encodeURIComponent(memberId)}/tier2`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-member-token': member?.memberToken || '',
      },
      body: JSON.stringify(aggregates),
    }
  );
  return parseJsonOrThrow(response, 'Failed to save extended listening stats.');
}

export async function joinRoomWithJsonApi(code, payload) {
  const response = await fetch(
    `${API_URL}/api/rooms/${encodeURIComponent(code)}/join-json`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  return parseJsonOrThrow(response, 'Failed to join room with JSON.');
}
