function buildBestItemMap(items = []) {
  const map = new Map();
  for (const item of items) {
    const itemId = item.id || item.spotifyId;
    if (!itemId) continue;

    const existing = map.get(itemId);
    if (!existing || item.rank < existing.bestRank) {
      map.set(itemId, { ...item, id: itemId, bestRank: item.rank });
    }
  }
  return map;
}

function jaccardPercent(mapA, mapB) {
  const keysA = new Set(mapA.keys());
  const keysB = new Set(mapB.keys());
  if (keysA.size === 0 && keysB.size === 0) return 0;

  let intersection = 0;
  for (const key of keysA) {
    if (keysB.has(key)) intersection += 1;
  }
  const union = new Set([...keysA, ...keysB]).size;
  return union === 0 ? 0 : Math.round((intersection / union) * 100);
}

function genreCosinePercent(genresA = [], genresB = []) {
  if (genresA.length === 0 || genresB.length === 0) {
    return { score: 0, hasGenres: false };
  }

  const mapA = new Map(genresA.map((g) => [g.name, g.count]));
  const mapB = new Map(genresB.map((g) => [g.name, g.count]));

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const count of mapA.values()) normA += count * count;
  for (const count of mapB.values()) normB += count * count;
  for (const [name, countA] of mapA.entries()) {
    const countB = mapB.get(name) || 0;
    dot += countA * countB;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return {
    score: denom === 0 ? 0 : Math.round((dot / denom) * 100),
    hasGenres: true,
  };
}

function averagePopularity(artistMap) {
  const artists = Array.from(artistMap.values()).filter(
    (a) => typeof a.popularity === 'number' && a.popularity > 0
  );
  if (artists.length === 0) return 0;
  const total = artists.reduce((sum, a) => sum + a.popularity, 0);
  return Math.round(total / artists.length);
}

function popularityLabel(avg) {
  if (avg >= 70) return 'Mainstream Hitmaker';
  if (avg >= 45) return 'Balanced Explorer';
  return 'Underground / Niche';
}

function averageReleaseYear(trackMap) {
  const years = [];
  for (const track of trackMap.values()) {
    const yr = Number(String(track.releaseDate || '').slice(0, 4));
    if (Number.isInteger(yr) && yr >= 1900 && yr <= 2100) {
      years.push(yr);
    }
  }
  if (years.length === 0) return null;
  const sum = years.reduce((a, b) => a + b, 0);
  return Math.round(sum / years.length);
}

function classifyChronotype(playsByHour = []) {
  let nightPlays = 0;
  let morningPlays = 0;
  let peakHour = 0;
  let maxPlays = -1;

  playsByHour.forEach((count, hour) => {
    if (count > maxPlays) {
      maxPlays = count;
      peakHour = hour;
    }
    if (hour >= 22 || hour <= 4) nightPlays += count;
    if (hour >= 5 && hour <= 11) morningPlays += count;
  });

  let label = 'Daytime Listener';
  if (nightPlays >= morningPlays && nightPlays > 0) {
    label = 'Night Owl';
  } else if (morningPlays > nightPlays) {
    label = 'Early Bird';
  }

  return { label, peakHour };
}

function findMostPlayedCommonSong(statsA, statsB) {
  const mapA = new Map();
  for (const track of statsA.topTracksByPlays || []) {
    const key = `${track.name.toLowerCase()}|||${track.artistName.toLowerCase()}`;
    mapA.set(key, track);
  }

  let best = null;
  for (const trackB of statsB.topTracksByPlays || []) {
    const key = `${trackB.name.toLowerCase()}|||${trackB.artistName.toLowerCase()}`;
    const trackA = mapA.get(key);
    if (!trackA) continue;

    const totalPlays = trackA.plays + trackB.plays;
    if (!best || totalPlays > best.totalPlays) {
      best = {
        name: trackA.name,
        artistName: trackA.artistName,
        playsA: trackA.plays,
        playsB: trackB.plays,
        totalPlays,
      };
    }
  }
  return best;
}

function buildTier2Metrics(memberA, memberB) {
  const statsA = memberA.tier2Stats;
  const statsB = memberB.tier2Stats;

  if (!statsA && !statsB) {
    return { status: 'none' };
  }

  if (statsA && !statsB) {
    return {
      status: 'partial',
      uploadedByName: memberA.displayName,
      missingMemberName: memberB.displayName,
      stats: statsA,
      chronotype: classifyChronotype(statsA.playsByHour),
    };
  }

  if (!statsA && statsB) {
    return {
      status: 'partial',
      uploadedByName: memberB.displayName,
      missingMemberName: memberA.displayName,
      stats: statsB,
      chronotype: classifyChronotype(statsB.playsByHour),
    };
  }

  const chronoA = classifyChronotype(statsA.playsByHour);
  const chronoB = classifyChronotype(statsB.playsByHour);

  return {
    status: 'both',
    yearA: statsA.year,
    yearB: statsB.year,
    minutes: {
      a: statsA.totalMinutes,
      b: statsB.totalMinutes,
      winner:
        statsA.totalMinutes === statsB.totalMinutes
          ? 'Tie'
          : statsA.totalMinutes > statsB.totalMinutes
          ? memberA.displayName
          : memberB.displayName,
    },
    mostPlayedCommonSong: findMostPlayedCommonSong(statsA, statsB),
    chronotype: {
      labelA: chronoA.label,
      peakHourA: chronoA.peakHour,
      labelB: chronoB.label,
      peakHourB: chronoB.peakHour,
    },
    discovery: {
      newArtistsA: statsA.newArtistsCount,
      newArtistsB: statsB.newArtistsCount,
      winner:
        statsA.newArtistsCount === statsB.newArtistsCount
          ? 'Tie'
          : statsA.newArtistsCount > statsB.newArtistsCount
          ? memberA.displayName
          : memberB.displayName,
    },
    skips: {
      skipRateA: statsA.skipRate,
      skipRateB: statsB.skipRate,
      higherSkipper:
        statsA.skipRate === statsB.skipRate
          ? 'Tie'
          : statsA.skipRate > statsB.skipRate
          ? memberA.displayName
          : memberB.displayName,
    },
    streak: {
      streakA: statsA.longestStreakDays,
      streakB: statsB.longestStreakDays,
      winner:
        statsA.longestStreakDays === statsB.longestStreakDays
          ? 'Tie'
          : statsA.longestStreakDays > statsB.longestStreakDays
          ? memberA.displayName
          : memberB.displayName,
    },
  };
}

/**
 * Compute full Tier 1 (Spotify API) + optional Tier 2 (extended history) comparison metrics.
 */
export function computePairMetrics(snapshotA, snapshotB, memberA, memberB) {
  const artistsA = buildBestItemMap(snapshotA.topArtists);
  const artistsB = buildBestItemMap(snapshotB.topArtists);
  const tracksA = buildBestItemMap(snapshotA.topTracks);
  const tracksB = buildBestItemMap(snapshotB.topTracks);

  const artistScore = jaccardPercent(artistsA, artistsB);
  const trackScore = jaccardPercent(tracksA, tracksB);
  const { score: genreScore, hasGenres } = genreCosinePercent(
    snapshotA.genres,
    snapshotB.genres
  );

  // Re-normalize weights if Spotify Development Mode omitted artist genres
  const weights = hasGenres
    ? { artist: 0.45, track: 0.35, genre: 0.2 }
    : { artist: 0.55, track: 0.45, genre: 0 };

  const matchScore = Math.round(
    artistScore * weights.artist + trackScore * weights.track + genreScore * weights.genre
  );

  const sharedArtists = [];
  for (const [id, artistA] of artistsA.entries()) {
    const artistB = artistsB.get(id);
    if (artistB) {
      sharedArtists.push({
        id,
        name: artistA.name,
        image: artistA.image || artistB.image || '',
        rankA: artistA.bestRank,
        rankB: artistB.bestRank,
      });
    }
  }
  sharedArtists.sort((a, b) => a.rankA + a.rankB - (b.rankA + b.rankB));

  const sharedTracks = [];
  for (const [id, trackA] of tracksA.entries()) {
    const trackB = tracksB.get(id);
    if (trackB) {
      sharedTracks.push({
        id,
        name: trackA.name,
        artistNames: trackA.artistNames?.length
          ? trackA.artistNames
          : [trackA.artistName || 'Unknown Artist'],
        albumImage: trackA.albumImage || trackB.albumImage || '',
        rankA: trackA.bestRank,
        rankB: trackB.bestRank,
      });
    }
  }
  sharedTracks.sort((a, b) => a.rankA + a.rankB - (b.rankA + b.rankB));

  const commonAnthem = sharedTracks.length > 0 ? sharedTracks[0] : null;

  const genreSetA = new Set((snapshotA.genres || []).map((g) => g.name));
  const genreSetB = new Set((snapshotB.genres || []).map((g) => g.name));
  const sharedGenres = Array.from(genreSetA).filter((g) => genreSetB.has(g));

  const onlyArtistsA = Array.from(artistsA.values())
    .filter((a) => !artistsB.has(a.id))
    .sort((a, b) => a.bestRank - b.bestRank)
    .slice(0, 3)
    .map((a) => a.name);

  const onlyArtistsB = Array.from(artistsB.values())
    .filter((b) => !artistsA.has(b.id))
    .sort((a, b) => a.bestRank - b.bestRank)
    .slice(0, 3)
    .map((b) => b.name);

  const onlyGenresA = (snapshotA.genres || [])
    .filter((g) => !genreSetB.has(g.name))
    .slice(0, 3)
    .map((g) => g.name);

  const onlyGenresB = (snapshotB.genres || [])
    .filter((g) => !genreSetA.has(g.name))
    .slice(0, 3)
    .map((g) => g.name);

  const avgPopularityA = averagePopularity(artistsA);
  const avgPopularityB = averagePopularity(artistsB);

  return {
    tier1: {
      matchScore,
      breakdown: {
        artistScore,
        trackScore,
        genreScore,
        hasGenres,
        weights,
      },
      sharedArtists,
      sharedTracks,
      sharedGenres,
      commonAnthem,
      biggestDisagreements: {
        onlyArtistsA,
        onlyArtistsB,
        onlyGenresA,
        onlyGenresB,
      },
      mainstreamVsNiche: {
        avgPopularityA,
        avgPopularityB,
        labelA: popularityLabel(avgPopularityA),
        labelB: popularityLabel(avgPopularityB),
      },
      diversity: {
        uniqueGenresA: genreSetA.size,
        uniqueGenresB: genreSetB.size,
        uniqueArtistsA: artistsA.size,
        uniqueArtistsB: artistsB.size,
      },
      listeningEra: {
        avgYearA: averageReleaseYear(tracksA),
        avgYearB: averageReleaseYear(tracksB),
        disclaimer:
          "TasteParty estimate based on your top tracks' release years — not Spotify's Listening Age.",
      },
    },
    tier2: buildTier2Metrics(memberA, memberB),
  };
}
