import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchPublicRevealApi } from '../api/reveals';
import ErrorBanner from '../components/ErrorBanner';
import RevealStoryDeck from '../components/reveal/RevealStoryDeck';

function setMetaTag(attrName, attrValue, content) {
  let tag = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

export default function PublicRevealPage() {
  const { revealId } = useParams();
  const [reveal, setReveal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    fetchPublicRevealApi(revealId)
      .then((data) => {
        if (cancelled) return;
        setReveal(data);

        const score = data.metrics?.tier1?.matchScore ?? 0;
        const title = `${data.memberA.displayName} × ${data.memberB.displayName}: ${score}% Match — TasteParty`;
        const desc =
          data.aiStory?.oneLineSummary ||
          `See ${data.memberA.displayName} & ${data.memberB.displayName}'s Spotify TasteParty Reveal.`;

        document.title = title;
        setMetaTag('property', 'og:title', title);
        setMetaTag('property', 'og:description', desc);
        setMetaTag('property', 'og:type', 'website');
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'This reveal is not publicly available.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [revealId]);

  if (loading) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center px-5">
        <p className="text-sm text-zinc-400">Loading public Reveal...</p>
      </main>
    );
  }

  if (error || !reveal) {
    return (
      <main className="flex min-h-[100dvh] flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-md space-y-4">
          <ErrorBanner message={error || 'Reveal not found.'} />
          <Link
            to="/"
            className="block w-full rounded-xl border border-zinc-700 px-4 py-3 text-center text-sm font-medium text-zinc-200 hover:bg-zinc-800"
          >
            Go to TasteParty Home
          </Link>
        </div>
      </main>
    );
  }

  return <RevealStoryDeck reveal={reveal} roomCode="" isPublicView />;
}
