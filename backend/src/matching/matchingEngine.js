const { MATCH_WEIGHTS, MATCH_THRESHOLD } = require('../config');

const SYNONYM_GROUPS = [
  ['black', 'dark', 'charcoal', 'ebony', 'midnight'],
  ['brown', 'tan', 'camel', 'chestnut', 'coffee'],
  ['blue', 'navy', 'cobalt', 'azure', 'denim'],
  ['red', 'crimson', 'maroon', 'burgundy'],
  ['silver', 'grey', 'gray', 'metallic', 'steel'],
  ['wallet', 'purse', 'billfold', 'cardholder'],
  ['leather', 'faux', 'hide', 'suede'],
  ['canteen', 'cafeteria', 'mess', 'foodcourt'],
  ['earbuds', 'airpods', 'earphones', 'headphones', 'pods'],
  ['phone', 'mobile', 'smartphone', 'iphone', 'android'],
  ['bottle', 'flask', 'thermos', 'tumbler', 'hydroflask'],
  ['glasses', 'spectacles', 'specs', 'eyewear'],
  ['bag', 'backpack', 'rucksack', 'satchel', 'tote'],
  ['laptop', 'notebook', 'macbook', 'ultrabook'],
  ['charger', 'adapter', 'cable', 'powerbank'],
  ['id', 'card', 'badge', 'identity', 'smartcard'],
  ['keys', 'keychain', 'keyring', 'fob'],
];

const SYNONYM_MAP = new Map();
for (const group of SYNONYM_GROUPS) {
  const canonical = group[0];
  for (const word of group) {
    SYNONYM_MAP.set(word, canonical);
  }
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'was', 'were', 'near', 'at', 'in', 'on', 'by', 'with',
  'and', 'or', 'of', 'to', 'for', 'my', 'i', 'lost', 'found', 'item', 'it', 'around',
]);

function normalizeTokens(text = '') {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t))
    .map((t) => SYNONYM_MAP.get(t) || t);
}

function buildTextVector(report) {
  const weightedTokens = new Map();
  const addTokens = (str, weight) => {
    for (const tok of normalizeTokens(str)) {
      weightedTokens.set(tok, (weightedTokens.get(tok) || 0) + weight);
    }
  };

  addTokens(report.title, 2.5);
  addTokens(report.description, 1.5);
  addTokens(report.color, 2.0);
  addTokens(report.brand, 2.0);
  addTokens(report.category, 1.8);
  addTokens(report.distinguishingFeatures, 1.5);
  return weightedTokens;
}

function cosineSimilarityMap(mapA, mapB) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [, v] of mapA) normA += v * v;
  for (const [k, v] of mapB) {
    normB += v * v;
    if (mapA.has(k)) dot += v * mapA.get(k);
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Computes a deterministic 16-d visual embedding from either raw image data (base64/URL)
 * or visual attributes when an image is simulated in a demo environment.
 */
function buildImageEmbedding(report) {
  const vec = new Array(16).fill(0);

  // If real image data URI is provided, sample byte distribution into 8 histogram bins
  if (report.imageData && typeof report.imageData === 'string' && report.imageData.length > 32) {
    const sample = report.imageData.slice(-256);
    for (let i = 0; i < sample.length; i++) {
      const code = sample.charCodeAt(i);
      vec[code % 8] += 1;
    }
  } else {
    // Visual attribute projection (color, category, material/shape cues)
    const visualTokens = normalizeTokens(
      `${report.color || ''} ${report.category || ''} ${report.title || ''} ${report.description || ''}`
    );
    for (const tok of visualTokens) {
      let hash = 0;
      for (let i = 0; i < tok.length; i++) {
        hash = (hash * 31 + tok.charCodeAt(i)) >>> 0;
      }
      vec[hash % 8] += 1.5;
    }
  }

  // Color & category structural channels (dims 8..15)
  const colorNorm = normalizeTokens(report.color || '')[0] || 'unknown';
  const catNorm = normalizeTokens(report.category || '')[0] || 'other';
  const colorHash = colorNorm.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const catHash = catNorm.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  vec[8 + (colorHash % 4)] += 2.5;
  vec[12 + (catHash % 4)] += 2.5;

  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

function computeImageSimilarity(reportA, reportB) {
  const vecA = reportA.imageEmbedding || buildImageEmbedding(reportA);
  const vecB = reportB.imageEmbedding || buildImageEmbedding(reportB);
  let dot = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
  }
  return Math.max(0, Math.min(1, dot));
}

function computeTextSimilarity(reportA, reportB) {
  const vecA = buildTextVector(reportA);
  const vecB = buildTextVector(reportB);
  let score = cosineSimilarityMap(vecA, vecB);

  // Category alignment bonus
  if (reportA.category && reportB.category && reportA.category === reportB.category) {
    score = Math.min(1, score * 0.85 + 0.15);
  }
  return Math.max(0, Math.min(1, score));
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeLocationSimilarity(reportA, reportB) {
  const locA = reportA.location || {};
  const locB = reportB.location || {};

  let geoScore = 0.5;
  let distanceMeters = null;

  if (
    typeof locA.lat === 'number' &&
    typeof locA.lng === 'number' &&
    typeof locB.lat === 'number' &&
    typeof locB.lng === 'number'
  ) {
    distanceMeters = Math.round(haversineMeters(locA.lat, locA.lng, locB.lat, locB.lng));
    // 250m scale: 0m -> 1.0, 100m -> ~0.67, 250m -> ~0.37, 1000m -> ~0.02
    geoScore = Math.exp(-distanceMeters / 250);
  }

  const nameA = (locA.name || '').toLowerCase();
  const nameB = (locB.name || '').toLowerCase();
  const sameCampusZone = nameA && nameB && (nameA === nameB || nameA.includes(nameB) || nameB.includes(nameA));
  if (sameCampusZone) {
    geoScore = Math.max(geoScore, 0.94);
  }

  return {
    score: Math.max(0, Math.min(1, geoScore)),
    distanceMeters,
  };
}

function computeTimeSimilarity(lostReport, foundReport) {
  const tLost = new Date(lostReport.timestamp).getTime();
  const tFound = new Date(foundReport.timestamp).getTime();
  if (Number.isNaN(tLost) || Number.isNaN(tFound)) {
    return { score: 0.5, hoursDiff: null };
  }

  const hoursDiff = (tFound - tLost) / (1000 * 60 * 60);
  if (hoursDiff >= 0) {
    // Found after lost: smooth decay over 48 hours
    const score = Math.exp(-hoursDiff / 48);
    return { score: Math.max(0, Math.min(1, score)), hoursDiff: Number(hoursDiff.toFixed(1)) };
  }
  // Found slightly before reported "last seen" (e.g. approximate user recall within 12h)
  const absHours = Math.abs(hoursDiff);
  if (absHours <= 12) {
    return { score: Math.max(0.25, 0.75 * Math.exp(-absHours / 12)), hoursDiff: Number(hoursDiff.toFixed(1)) };
  }
  return { score: 0.1, hoursDiff: Number(hoursDiff.toFixed(1)) };
}

function scorePair(lostReport, foundReport) {
  const imageScore = computeImageSimilarity(lostReport, foundReport);
  const textScore = computeTextSimilarity(lostReport, foundReport);
  const locResult = computeLocationSimilarity(lostReport, foundReport);
  const timeResult = computeTimeSimilarity(lostReport, foundReport);

  const overallScore =
    MATCH_WEIGHTS.image * imageScore +
    MATCH_WEIGHTS.text * textScore +
    MATCH_WEIGHTS.location * locResult.score +
    MATCH_WEIGHTS.time * timeResult.score;

  const round2 = (n) => Math.round(n * 100) / 100;
  const pct = (n) => Math.round(n * 100);

  return {
    overallScore: round2(overallScore),
    confidencePercent: pct(overallScore),
    breakdown: {
      image: { score: round2(imageScore), percent: pct(imageScore), weight: MATCH_WEIGHTS.image },
      text: { score: round2(textScore), percent: pct(textScore), weight: MATCH_WEIGHTS.text },
      location: {
        score: round2(locResult.score),
        percent: pct(locResult.score),
        weight: MATCH_WEIGHTS.location,
        distanceMeters: locResult.distanceMeters,
      },
      time: {
        score: round2(timeResult.score),
        percent: pct(timeResult.score),
        weight: MATCH_WEIGHTS.time,
        hoursDiff: timeResult.hoursDiff,
      },
    },
    disclaimer: 'Similarity score only — not guaranteed ownership. Complete verification before handover.',
  };
}

/**
 * Runs forward matching (new found vs existing lost) AND reverse matching
 * (new lost vs existing found), returning matches above MATCH_THRESHOLD.
 */
function findMatchesForReport(newReport, allReports, threshold = MATCH_THRESHOLD) {
  const oppositeType = newReport.type === 'lost' ? 'found' : 'lost';
  const candidates = allReports.filter(
    (r) =>
      r.id !== newReport.id &&
      r.type === oppositeType &&
      r.status !== 'recovered' &&
      r.status !== 'flagged' &&
      r.userId !== newReport.userId
  );

  const results = [];
  for (const candidate of candidates) {
    const lostReport = newReport.type === 'lost' ? newReport : candidate;
    const foundReport = newReport.type === 'found' ? newReport : candidate;
    const evaluation = scorePair(lostReport, foundReport);

    if (evaluation.overallScore >= threshold) {
      const isReverseMatch =
        newReport.type === 'lost' &&
        new Date(candidate.createdAt || candidate.timestamp).getTime() <
          new Date(newReport.createdAt || newReport.timestamp).getTime();

      results.push({
        lostReportId: lostReport.id,
        foundReportId: foundReport.id,
        isReverseMatch,
        ...evaluation,
      });
    }
  }

  return results.sort((a, b) => b.overallScore - a.overallScore);
}

module.exports = {
  buildImageEmbedding,
  computeImageSimilarity,
  computeTextSimilarity,
  computeLocationSimilarity,
  computeTimeSimilarity,
  scorePair,
  findMatchesForReport,
  normalizeTokens,
};
