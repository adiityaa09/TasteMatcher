import { useState } from 'react';
import { motion } from 'framer-motion';
import { API_URL } from '../../api/config';
import DuoShareCard from './DuoShareCard';

function formatHour(hour) {
  if (typeof hour !== 'number' || hour < 0 || hour > 23) return '—';
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${suffix}`;
}

function TrackCard({ track, badge }) {
  if (!track) return null;
  const artists = Array.isArray(track.artistNames)
    ? track.artistNames.join(', ')
    : track.artistName || '';

  const content = (
    <div className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-3 text-left">
      {track.albumImage ? (
        <img
          src={track.albumImage}
          alt={track.name}
          className="h-12 w-12 shrink-0 rounded-xl object-cover"
        />
      ) : (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-xs text-zinc-500">
          ♪
        </div>
      )}
      <div className="min-w-0 flex-1">
        {badge && (
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
            {badge}
          </p>
        )}
        <p className="truncate text-sm font-semibold text-white">{track.name}</p>
        <p className="truncate text-xs text-zinc-400">{artists}</p>
      </div>
      {track.spotifyUrl && (
        <span className="shrink-0 text-xs font-medium text-emerald-400">Play ↗</span>
      )}
    </div>
  );

  if (track.spotifyUrl) {
    return (
      <a
        href={track.spotifyUrl}
        target="_blank"
        rel="noreferrer"
        className="block transition hover:opacity-90"
      >
        {content}
      </a>
    );
  }

  return content;
}

function IntroSlide({ reveal, storyLoading }) {
  const { memberA, memberB, aiStory } = reveal;

  return (
    <div className="flex flex-col items-center justify-center space-y-6 text-center">
      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium uppercase tracking-wider text-emerald-400">
        TasteParty Reveal
      </span>

      <p className="text-sm font-medium text-zinc-300">
        {memberA.displayName} <span className="text-emerald-400">×</span> {memberB.displayName}
      </p>

      {storyLoading && !aiStory ? (
        <div className="space-y-2 py-4">
          <p className="text-2xl font-bold text-white">Writing your music story...</p>
          <p className="text-xs text-zinc-400">Checking your shared artists &amp; vibes</p>
        </div>
      ) : (
        <div className="space-y-3">
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {aiStory?.title || 'Your Taste Reveal'}
          </h2>
          {aiStory?.oneLineSummary && (
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-zinc-300">
              {aiStory.oneLineSummary}
            </p>
          )}
        </div>
      )}

      <p className="text-xs text-zinc-500">Tap the right side to continue →</p>
    </div>
  );
}

function ScoreSlide({ reveal }) {
  const { tier1 } = reveal.metrics;
  const { breakdown } = tier1;

  const bars = [
    {
      label: 'Top Artists Overlap',
      score: breakdown.artistScore,
      weight: Math.round((breakdown.weights?.artist || 0) * 100),
    },
    {
      label: 'Top Tracks Overlap',
      score: breakdown.trackScore,
      weight: Math.round((breakdown.weights?.track || 0) * 100),
    },
    ...(breakdown.hasGenres
      ? [
          {
            label: 'Genre Similarity',
            score: breakdown.genreScore,
            weight: Math.round((breakdown.weights?.genre || 0) * 100),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          Compatibility Score
        </p>
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="text-6xl font-black tracking-tight text-white"
        >
          {tier1.matchScore}%
        </motion.div>
        <p className="text-xs text-zinc-400">
          Based on your Spotify short, medium, and long-term favorites
        </p>
      </div>

      <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
        {bars.map((bar) => (
          <div key={bar.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">
                {bar.label} <span className="text-zinc-500">({bar.weight}% weight)</span>
              </span>
              <span className="font-semibold text-emerald-400">{bar.score}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <motion.div
                className="h-full rounded-full bg-emerald-500"
                initial={{ width: 0 }}
                animate={{ width: `${bar.score}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              />
            </div>
          </div>
        ))}
        {!breakdown.hasGenres && (
          <p className="text-[11px] text-zinc-500">
            Genre tags were omitted by Spotify, so weights adjusted to Artists &amp; Tracks.
          </p>
        )}
      </div>
    </div>
  );
}

function SharedVibesSlide({ reveal }) {
  const { tier1 } = reveal.metrics;
  const { aiStory } = reveal;
  const featuredTrack = tier1.commonAnthem || aiStory?.vibeSong || null;
  const featuredLabel = tier1.commonAnthem ? 'Common Anthem' : 'Shared Vibe Song';

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          What Connects You
        </p>
        <h2 className="text-2xl font-bold text-white">Shared Favorites</h2>
      </div>

      {featuredTrack ? (
        <TrackCard track={featuredTrack} badge={featuredLabel} />
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 text-center text-xs text-zinc-400">
          No exact shared top track — you each bring fresh picks.
        </div>
      )}

      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Shared Artists ({tier1.sharedArtists.length})
        </h3>
        {tier1.sharedArtists.length === 0 ? (
          <p className="text-xs text-zinc-500">No overlapping artists in your top lists.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {tier1.sharedArtists.slice(0, 8).map((artist) => (
              <div
                key={artist.id}
                className="flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-200"
              >
                {artist.image && (
                  <img
                    src={artist.image}
                    alt={artist.name}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                )}
                <span>{artist.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {tier1.sharedGenres.length > 0 && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Shared Genres
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {tier1.sharedGenres.slice(0, 8).map((genre) => (
              <span
                key={genre}
                className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-300"
              >
                {genre}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StoryAndEraSlide({ reveal, storyLoading }) {
  const { memberA, memberB, aiStory, metrics } = reveal;
  const { listeningEra, mainstreamVsNiche, diversity } = metrics.tier1;

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          The Story
        </p>
        <h2 className="text-2xl font-bold text-white">Why You Match</h2>
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
        <p className="text-sm leading-relaxed text-zinc-200">
          {storyLoading && !aiStory
            ? 'Crafting your personalized match breakdown...'
            : aiStory?.whyYouMatch || 'Your listening snapshots reveal an interesting musical overlap.'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-1">
          <p className="text-zinc-500">{memberA.displayName}</p>
          <p className="text-base font-bold text-white">
            {listeningEra.avgYearA ? `${listeningEra.avgYearA} Era` : 'Mixed Era'}
          </p>
          <p className="text-emerald-400">{mainstreamVsNiche.labelA}</p>
          <p className="text-zinc-500">
            {diversity.uniqueArtistsA} artists · {diversity.uniqueGenresA} genres
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-1">
          <p className="text-zinc-500">{memberB.displayName}</p>
          <p className="text-base font-bold text-white">
            {listeningEra.avgYearB ? `${listeningEra.avgYearB} Era` : 'Mixed Era'}
          </p>
          <p className="text-emerald-400">{mainstreamVsNiche.labelB}</p>
          <p className="text-zinc-500">
            {diversity.uniqueArtistsB} artists · {diversity.uniqueGenresB} genres
          </p>
        </div>
      </div>

      <p className="text-center text-[11px] text-zinc-500">{listeningEra.disclaimer}</p>
    </div>
  );
}

function ClashSlide({ reveal }) {
  const { memberA, memberB, aiStory, metrics } = reveal;
  const { biggestDisagreements } = metrics.tier1;

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
          Where You Differ
        </p>
        <h2 className="text-2xl font-bold text-white">Friendly Clash</h2>
      </div>

      {aiStory?.friendlyClash && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
          <p className="text-sm leading-relaxed text-zinc-200">{aiStory.friendlyClash}</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-2">
          <p className="font-semibold text-white truncate">Only {memberA.displayName}</p>
          <ul className="space-y-1 text-zinc-300">
            {biggestDisagreements.onlyArtistsA.length > 0 ? (
              biggestDisagreements.onlyArtistsA.map((name) => <li key={name}>• {name}</li>)
            ) : (
              <li className="text-zinc-500">No standout solo artists</li>
            )}
          </ul>
          {biggestDisagreements.onlyGenresA.length > 0 && (
            <p className="text-[11px] text-zinc-500">
              {biggestDisagreements.onlyGenresA.join(', ')}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-2">
          <p className="font-semibold text-white truncate">Only {memberB.displayName}</p>
          <ul className="space-y-1 text-zinc-300">
            {biggestDisagreements.onlyArtistsB.length > 0 ? (
              biggestDisagreements.onlyArtistsB.map((name) => <li key={name}>• {name}</li>)
            ) : (
              <li className="text-zinc-500">No standout solo artists</li>
            )}
          </ul>
          {biggestDisagreements.onlyGenresB.length > 0 && (
            <p className="text-[11px] text-zinc-500">
              {biggestDisagreements.onlyGenresB.join(', ')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Tier2Slide({ reveal }) {
  const { memberA, memberB, metrics } = reveal;
  const tier2 = metrics.tier2;

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          Extended History Bonus
        </p>
        <h2 className="text-2xl font-bold text-white">Deep Dive Stats</h2>
        <p className="text-xs text-zinc-400">
          {memberA.displayName} ({tier2.yearA}) × {memberB.displayName} ({tier2.yearB})
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-1">
          <p className="text-zinc-500">Minutes Listened</p>
          <p className="font-semibold text-white">
            {tier2.minutes.a.toLocaleString()} vs {tier2.minutes.b.toLocaleString()}
          </p>
          <p className="text-emerald-400">More: {tier2.minutes.winner}</p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-1">
          <p className="text-zinc-500">Longest Streak</p>
          <p className="font-semibold text-white">
            {tier2.streak.streakA}d vs {tier2.streak.streakB}d
          </p>
          <p className="text-emerald-400">Winner: {tier2.streak.winner}</p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-1">
          <p className="text-zinc-500">Listening Clock</p>
          <p className="font-semibold text-white">
            {tier2.chronotype.labelA} ({formatHour(tier2.chronotype.peakHourA)})
          </p>
          <p className="text-zinc-300">
            {tier2.chronotype.labelB} ({formatHour(tier2.chronotype.peakHourB)})
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-1">
          <p className="text-zinc-500">Skip &amp; Discovery</p>
          <p className="font-semibold text-white">
            Skips: {tier2.skips.skipRateA}% vs {tier2.skips.skipRateB}%
          </p>
          <p className="text-zinc-300">
            New artists: {tier2.discovery.newArtistsA} vs {tier2.discovery.newArtistsB}
          </p>
        </div>
      </div>

      {tier2.mostPlayedCommonSong && (
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
            Most-Played Common Track
          </p>
          <p className="mt-1 text-sm font-semibold text-white">
            {tier2.mostPlayedCommonSong.name} — {tier2.mostPlayedCommonSong.artistName}
          </p>
          <p className="text-zinc-400">
            {tier2.mostPlayedCommonSong.playsA} + {tier2.mostPlayedCommonSong.playsB} ={' '}
            {tier2.mostPlayedCommonSong.totalPlays} total plays
          </p>
        </div>
      )}
    </div>
  );
}

function DuetPlaylistSlide({ reveal, storyLoading, isPublicView, onRegenerateStory }) {
  const { aiStory } = reveal;
  const tracks = aiStory?.duetPlaylist?.tracks || [];

  return (
    <div className="space-y-4">
      <div className="text-center space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          Verified on Spotify
        </p>
        <h2 className="text-2xl font-bold text-white">
          {aiStory?.duetPlaylist?.name || 'Your Duet Playlist'}
        </h2>
        {aiStory?.isFallback && (
          <p className="text-[11px] text-amber-400">
            Showing quick backup summary (AI storyteller unavailable right now).
          </p>
        )}
      </div>

      {storyLoading && !aiStory ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center text-xs text-zinc-400">
          Curating and verifying your 5-song duet playlist...
        </div>
      ) : tracks.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 text-center text-xs text-zinc-400">
          No verified duet tracks available yet.
        </div>
      ) : (
        <div className="space-y-2">
          {tracks.map((track) => (
            <TrackCard key={track.id} track={track} />
          ))}
        </div>
      )}

      {!isPublicView && (
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            disabled={storyLoading}
            onClick={onRegenerateStory}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
          >
            {storyLoading ? 'Generating Story...' : 'Regenerate AI Story'}
          </button>
        </div>
      )}
    </div>
  );
}

function ShareSlide({ reveal, isPublicView, shareSaving, onToggleShare }) {
  const [copiedPublic, setCopiedPublic] = useState(false);

  const bothOptedIn = Boolean(reveal.allowSharingByA && reveal.allowSharingByB);
  const viewerAllowed =
    reveal.viewerRole === 'A' ? Boolean(reveal.allowSharingByA) : Boolean(reveal.allowSharingByB);
  const partnerName =
    reveal.viewerRole === 'A' ? reveal.memberB.displayName : reveal.memberA.displayName;
  const partnerAllowed =
    reveal.viewerRole === 'A' ? Boolean(reveal.allowSharingByB) : Boolean(reveal.allowSharingByA);

  const publicOgUrl = `${API_URL}/r/${reveal.revealId}`;

  function handleCopyPublicLink() {
    navigator.clipboard.writeText(publicOgUrl).then(() => {
      setCopiedPublic(true);
      setTimeout(() => setCopiedPublic(false), 2000);
    });
  }

  return (
    <div className="space-y-4">
      <div className="text-center space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          Save &amp; Share
        </p>
        <h2 className="text-2xl font-bold text-white">Your Duo Card</h2>
      </div>

      <DuoShareCard reveal={reveal} />

      {!isPublicView && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3 text-xs">
          <div className="space-y-1">
            <p className="font-semibold text-zinc-200">Public Link (Both Must Opt In)</p>
            <p className="text-zinc-400">
              {bothOptedIn
                ? 'Both of you opted in — your public link is live.'
                : partnerAllowed
                ? `${partnerName} opted in. Opt in below to unlock the public link.`
                : viewerAllowed
                ? `You opted in. Waiting for ${partnerName} to opt in too.`
                : 'Private by default. Both friends must opt in to publish a link.'}
            </p>
          </div>

          <button
            type="button"
            disabled={shareSaving}
            onClick={() => onToggleShare(!viewerAllowed)}
            className={`w-full rounded-xl border px-3 py-2 font-medium transition disabled:opacity-50 ${
              viewerAllowed
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/20'
                : 'border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-800'
            }`}
          >
            {shareSaving
              ? 'Updating...'
              : viewerAllowed
              ? 'Public Sharing Opted In ✓ (Click to Turn Off)'
              : 'Opt In to Public Link'}
          </button>

          {bothOptedIn && (
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyPublicLink}
                className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-medium text-zinc-200 hover:bg-zinc-800"
              >
                {copiedPublic ? 'Copied Link!' : 'Copy Public Link'}
              </button>
              <a
                href={`/r/${reveal.revealId}`}
                className="rounded-xl bg-zinc-800 px-3 py-2 font-medium text-white hover:bg-zinc-700"
              >
                Preview ↗
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Build the ordered list of slides for a Reveal (Tier 2 slide only when both uploaded).
 */
export function buildRevealSlides(
  reveal,
  { storyLoading, isPublicView = false, shareSaving = false, onRegenerateStory, onToggleShare }
) {
  const slides = [
    {
      id: 'intro',
      render: () => <IntroSlide reveal={reveal} storyLoading={storyLoading} />,
    },
    {
      id: 'score',
      render: () => <ScoreSlide reveal={reveal} />,
    },
    {
      id: 'shared',
      render: () => <SharedVibesSlide reveal={reveal} />,
    },
    {
      id: 'story',
      render: () => <StoryAndEraSlide reveal={reveal} storyLoading={storyLoading} />,
    },
    {
      id: 'clash',
      render: () => <ClashSlide reveal={reveal} />,
    },
  ];

  if (reveal.metrics?.tier2?.status === 'both') {
    slides.push({
      id: 'tier2',
      render: () => <Tier2Slide reveal={reveal} />,
    });
  }

  slides.push({
    id: 'playlist',
    render: () => (
      <DuetPlaylistSlide
        reveal={reveal}
        storyLoading={storyLoading}
        isPublicView={isPublicView}
        onRegenerateStory={onRegenerateStory}
      />
    ),
  });

  slides.push({
    id: 'share',
    render: () => (
      <ShareSlide
        reveal={reveal}
        isPublicView={isPublicView}
        shareSaving={shareSaving}
        onToggleShare={onToggleShare}
      />
    ),
  });

  return slides;
}
