import { API_URL } from './config';
import { getRoomMember } from '../utils/roomTokens';

async function parseJsonOrThrow(response, fallbackMsg) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || fallbackMsg);
  }
  return data;
}

export async function createRevealApi(roomCode, targetMemberId) {
  const member = getRoomMember(roomCode);
  const response = await fetch(`${API_URL}/api/reveals`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-member-token': member?.memberToken || '',
    },
    body: JSON.stringify({ roomCode, targetMemberId }),
  });
  return parseJsonOrThrow(response, 'Failed to create reveal.');
}

export async function fetchPrivateRevealApi(roomCode, revealId) {
  const member = getRoomMember(roomCode);
  const response = await fetch(`${API_URL}/api/reveals/${encodeURIComponent(revealId)}`, {
    headers: {
      'x-member-token': member?.memberToken || '',
    },
  });
  return parseJsonOrThrow(response, 'Could not load reveal.');
}

export async function generateRevealStoryApi(roomCode, revealId, regenerate = false) {
  const member = getRoomMember(roomCode);
  const response = await fetch(
    `${API_URL}/api/reveals/${encodeURIComponent(revealId)}/story`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-member-token': member?.memberToken || '',
      },
      body: JSON.stringify({ regenerate }),
    }
  );
  return parseJsonOrThrow(response, 'Could not generate AI story.');
}

export async function updateRevealShareApi(roomCode, revealId, allow) {
  const member = getRoomMember(roomCode);
  const response = await fetch(
    `${API_URL}/api/reveals/${encodeURIComponent(revealId)}/share`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-member-token': member?.memberToken || '',
      },
      body: JSON.stringify({ allow }),
    }
  );
  return parseJsonOrThrow(response, 'Could not update sharing setting.');
}

export async function fetchPublicRevealApi(revealId) {
  const response = await fetch(
    `${API_URL}/api/reveals/${encodeURIComponent(revealId)}/public`
  );
  return parseJsonOrThrow(response, 'Could not load public reveal.');
}
