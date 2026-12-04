import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  fetchPrivateRevealApi,
  generateRevealStoryApi,
  updateRevealShareApi,
} from '../api/reveals';
import ErrorBanner from '../components/ErrorBanner';
import RevealStoryDeck from '../components/reveal/RevealStoryDeck';

export default function RevealPage() {
  const { code, revealId } = useParams();
  const [reveal, setReveal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [storyLoading, setStoryLoading] = useState(false);
  const [storyError, setStoryError] = useState('');
  const [shareSaving, setShareSaving] = useState(false);

  const requestStory = useCallback(
    async (regenerate = false) => {
      setStoryLoading(true);
      setStoryError('');
      try {
        const data = await generateRevealStoryApi(code, revealId, regenerate);
        setReveal((prev) => (prev ? { ...prev, aiStory: data.aiStory } : prev));
      } catch (err) {
        setStoryError(err.message || 'Could not generate AI story.');
      } finally {
        setStoryLoading(false);
      }
    },
    [code, revealId]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    fetchPrivateRevealApi(code, revealId)
      .then((data) => {
        if (cancelled) return;
        setReveal(data);
        setLoading(false);

        if (!data.aiStory) {
          requestStory(false);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Could not load reveal.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [code, revealId, requestStory]);

  if (loading) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center px-5">
        <p className="text-sm text-zinc-400">Loading your Reveal...</p>
      </main>
    );
  }

  if (error || !reveal) {
    return (
      <main className="flex min-h-[100dvh] flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-md space-y-4">
          <ErrorBanner message={error || 'Reveal not found.'} />
          <Link
            to={`/room/${code}`}
            className="block w-full rounded-xl border border-zinc-700 px-4 py-3 text-center text-sm font-medium text-zinc-200 hover:bg-zinc-800"
          >
            Back to Room
          </Link>
        </div>
      </main>
    );
  }

  async function handleToggleShare(allow) {
    setShareSaving(true);
    setStoryError('');
    try {
      const res = await updateRevealShareApi(code, revealId, allow);
      setReveal((prev) =>
        prev
          ? {
              ...prev,
              allowSharingByA: res.allowSharingByA,
              allowSharingByB: res.allowSharingByB,
            }
          : prev
      );
    } catch (err) {
      setStoryError(err.message || 'Could not update sharing setting.');
    } finally {
      setShareSaving(false);
    }
  }

  return (
    <RevealStoryDeck
      reveal={reveal}
      roomCode={code}
      storyLoading={storyLoading}
      storyError={storyError}
      shareSaving={shareSaving}
      onDismissStoryError={() => setStoryError('')}
      onRegenerateStory={() => requestStory(true)}
      onToggleShare={handleToggleShare}
    />
  );
}
