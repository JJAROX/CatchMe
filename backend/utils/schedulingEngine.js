function rankProposedSlots(candidates, totalMembers) {
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return [];
  }

  const safeTotal = Math.max(1, Number(totalMembers) || 1);

  const normalized = candidates
    .map((slot) => {
      const available = Math.max(0, Math.min(safeTotal, Number(slot.availableCount) || 0));
      const ratio = available / safeTotal;
      return {
        id: slot.id,
        title: slot.title,
        date_subtitle: slot.dateSubtitle,
        date_short: slot.dateShort,
        available_count: available,
        total_members: safeTotal,
        attendance_label: `${available} z ${safeTotal} osób`,
        attendance_ratio: Number(ratio.toFixed(2)),
        is_best: false,
      };
    })
    .filter((slot) => slot.available_count > 0)
    .sort((a, b) => b.available_count - a.available_count);

  if (normalized.length > 0) {
    normalized[0].is_best = true;
  }

  return normalized;
}

function buildCandidatesForRange(rangeType, totalMembers) {
  const safeTotal = Math.max(1, Number(totalMembers) || 1);

  if (rangeType === 'week') {
    return [
      {
        id: 'tue-1830',
        title: 'Wtorek 18:30',
        dateSubtitle: '20 października',
        dateShort: '20 paź',
        availableCount: safeTotal,
      },
      {
        id: 'thu-1900',
        title: 'Czwartek 19:00',
        dateSubtitle: '22 października',
        dateShort: '22 paź',
        availableCount: Math.max(1, safeTotal - 1),
      },
      {
        id: 'wed-1730',
        title: 'Środa 17:30',
        dateSubtitle: '21 października',
        dateShort: '21 paź',
        availableCount: Math.max(1, safeTotal - 2),
      },
    ];
  }

  return [
    {
      id: 'fri-1900',
      title: 'Piątek 19:00',
      dateSubtitle: '23 października',
      dateShort: '23 paź',
      availableCount: safeTotal,
    },
    {
      id: 'sat-1830',
      title: 'Sobota 18:30',
      dateSubtitle: '24 października',
      dateShort: '24 paź',
      availableCount: Math.max(1, safeTotal - 1),
    },
    {
      id: 'sun-1600',
      title: 'Niedziela 16:00',
      dateSubtitle: '25 października',
      dateShort: '25 paź',
      availableCount: Math.max(1, safeTotal - 2),
    },
  ];
}

function tallyLocationVotes(votes) {
  if (!Array.isArray(votes) || votes.length === 0) {
    return { winner: null, ranking: [] };
  }

  const counts = new Map();
  for (const vote of votes) {
    if (!vote || !vote.location) continue;
    const key = vote.location.trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const ranking = Array.from(counts.entries())
    .map(([location, count]) => ({ location, count }))
    .sort((a, b) => b.count - a.count || a.location.localeCompare(b.location));

  return {
    winner: ranking.length > 0 ? ranking[0].location : null,
    ranking,
  };
}

module.exports = {
  rankProposedSlots,
  buildCandidatesForRange,
  tallyLocationVotes,
};