import { API_URL } from './config';

export async function fetchSnapshot(shareId) {
  const response = await fetch(`${API_URL}/api/snapshots/${encodeURIComponent(shareId)}`);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'Could not load snapshot.');
  }

  return data;
}
