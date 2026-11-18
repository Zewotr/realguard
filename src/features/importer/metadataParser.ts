export interface ParsedMediaMetadata {
  kind: 'movie' | 'episode';
  title: string;
  seriesTitle?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  releaseYear?: number;
}

const NOISE_WORDS = [
  '1080p', '720p', '480p', '2160p', '4k', 'uhd', 'bluray', 'blu-ray', 'web-dl',
  'webrip', 'web', 'hdtv', 'dvdrip', 'x264', 'x265', 'hevc', 'avc', 'aac',
  'dts', 'dd5.1', 'atmos', 'repack', 'proper', 'remux', 'yify', 'rarbg',
];

export function parseFilenameMetadata(filename: string): ParsedMediaMetadata {
  // 1. Remove extension
  const withoutExt = filename.replace(/\.[a-zA-Z0-9]{2,4}$/, '');

  // 2. Normalize separators (dots, underscores to spaces)
  const cleanName = withoutExt.replace(/[._]/g, ' ').trim();

  // 3. Check for SxxExx or SxEE pattern (e.g. S01E02, S1E3, 1x02)
  const sxxExxMatch = cleanName.match(/(.+?)\s+S(\d{1,2})E(\d{1,3})/i);
  if (sxxExxMatch) {
    const rawSeries = sxxExxMatch[1].trim();
    const seasonNumber = parseInt(sxxExxMatch[2], 10);
    const episodeNumber = parseInt(sxxExxMatch[3], 10);
    const seriesTitle = cleanSeriesTitle(rawSeries);
    return {
      kind: 'episode',
      seriesTitle,
      seasonNumber,
      episodeNumber,
      title: `${seriesTitle} S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`,
    };
  }

  const numByNumMatch = cleanName.match(/(.+?)\s+(\d{1,2})x(\d{1,3})/i);
  if (numByNumMatch) {
    const rawSeries = numByNumMatch[1].trim();
    const seasonNumber = parseInt(numByNumMatch[2], 10);
    const episodeNumber = parseInt(numByNumMatch[3], 10);
    const seriesTitle = cleanSeriesTitle(rawSeries);
    return {
      kind: 'episode',
      seriesTitle,
      seasonNumber,
      episodeNumber,
      title: `${seriesTitle} S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`,
    };
  }

  // 4. Check for Movie with Year (e.g. "Inception (2010)" or "Inception 2010")
  const yearMatch = cleanName.match(/(.+?)\s*\(?((?:19|20)\d{2})\)?(?:\s+.*)?$/);
  if (yearMatch) {
    const rawTitle = yearMatch[1].trim();
    const year = parseInt(yearMatch[2], 10);
    return {
      kind: 'movie',
      title: stripNoiseWords(rawTitle),
      releaseYear: year,
    };
  }

  // 5. Default to Movie with cleaned title
  return {
    kind: 'movie',
    title: stripNoiseWords(cleanName),
  };
}

function cleanSeriesTitle(raw: string): string {
  // Strip trailing year if present in series name (e.g., "The Flash (2014)" -> "The Flash")
  return stripNoiseWords(raw).replace(/\s*\((?:19|20)\d{2}\)$/, '').trim();
}

function stripNoiseWords(raw: string): string {
  const words = raw.split(/\s+/);
  const filtered: string[] = [];

  for (const w of words) {
    const lower = w.toLowerCase().replace(/[[\]()]/g, '');
    if (NOISE_WORDS.includes(lower)) {
      break; // Stop at first technical tag
    }
    filtered.push(w);
  }

  return filtered.join(' ').trim() || raw;
}

