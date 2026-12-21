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

const MONTHS_GENITIVE = [
  'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca',
  'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia',
];

const MONTHS_SHORT = [
  'sty', 'lut', 'mar', 'kwi', 'maj', 'cze',
  'lip', 'sie', 'wrz', 'paź', 'lis', 'gru',
];

function getUpcomingWeekday(referenceDate, targetDay) {
  const date = new Date(referenceDate);
  date.setHours(12, 0, 0, 0);
  const diff = (targetDay - date.getDay() + 7) % 7 || 7;
  date.setDate(date.getDate() + diff);
  return date;
}

function addDays(baseDate, days) {
  const copy = new Date(baseDate);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function formatPolishDate(date) {
  const day = date.getDate();
  const monthIdx = date.getMonth();
  return {
    dateSubtitle: `${day} ${MONTHS_GENITIVE[monthIdx]}`,
    dateShort: `${day} ${MONTHS_SHORT[monthIdx]}`,
  };
}

function buildCandidatesForRange(rangeType, totalMembers, referenceDate = new Date()) {
  const safeTotal = Math.max(1, Number(totalMembers) || 1);

  if (rangeType === 'week') {
    const tue = getUpcomingWeekday(referenceDate, 2); // najbliższy wtorek
    const wed = addDays(tue, 1);
    const thu = addDays(tue, 2);

    const tueFmt = formatPolishDate(tue);
    const wedFmt = formatPolishDate(wed);
    const thuFmt = formatPolishDate(thu);

    return [
      {
        id: 'tue-1830',
        title: 'Wtorek 18:30',
        dateSubtitle: tueFmt.dateSubtitle,
        dateShort: tueFmt.dateShort,
        availableCount: safeTotal,
      },
      {
        id: 'thu-1900',
        title: 'Czwartek 19:00',
        dateSubtitle: thuFmt.dateSubtitle,
        dateShort: thuFmt.dateShort,
        availableCount: Math.max(1, safeTotal - 1),
      },
      {
        id: 'wed-1730',
        title: 'Środa 17:30',
        dateSubtitle: wedFmt.dateSubtitle,
        dateShort: wedFmt.dateShort,
        availableCount: Math.max(1, safeTotal - 2),
      },
    ];
  }

  const fri = getUpcomingWeekday(referenceDate, 5); // najbliższy piątek
  const sat = addDays(fri, 1);
  const sun = addDays(fri, 2);

  const friFmt = formatPolishDate(fri);
  const satFmt = formatPolishDate(sat);
  const sunFmt = formatPolishDate(sun);

  return [
    {
      id: 'fri-1900',
      title: 'Piątek 19:00',
      dateSubtitle: friFmt.dateSubtitle,
      dateShort: friFmt.dateShort,
      availableCount: safeTotal,
    },
    {
      id: 'sat-1830',
      title: 'Sobota 18:30',
      dateSubtitle: satFmt.dateSubtitle,
      dateShort: satFmt.dateShort,
      availableCount: Math.max(1, safeTotal - 1),
    },
    {
      id: 'sun-1600',
      title: 'Niedziela 16:00',
      dateSubtitle: sunFmt.dateSubtitle,
      dateShort: sunFmt.dateShort,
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