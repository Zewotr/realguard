import { parseFilenameMetadata } from '../metadataParser';

describe('parseFilenameMetadata', () => {
  it('detects SxxExx TV series episode', () => {
    const res = parseFilenameMetadata('Breaking.Bad.S01E02.720p.HDTV.x264.mkv');
    expect(res.kind).toBe('episode');
    expect(res.seriesTitle).toBe('Breaking Bad');
    expect(res.seasonNumber).toBe(1);
    expect(res.episodeNumber).toBe(2);
    expect(res.title).toBe('Breaking Bad S01E02');
  });

  it('detects SxEE pattern', () => {
    const res = parseFilenameMetadata('Stranger Things 1x03 Chapter Three.mp4');
    expect(res.kind).toBe('episode');
    expect(res.seriesTitle).toBe('Stranger Things');
    expect(res.seasonNumber).toBe(1);
    expect(res.episodeNumber).toBe(3);
  });

  it('detects movie with release year and strips technical tags', () => {
    const res = parseFilenameMetadata('Inception.2010.1080p.BluRay.x264.mp4');
    expect(res.kind).toBe('movie');
    expect(res.title).toBe('Inception');
    expect(res.releaseYear).toBe(2010);
  });

  it('detects movie with parenthesis year', () => {
    const res = parseFilenameMetadata('Interstellar (2014).mkv');
    expect(res.kind).toBe('movie');
    expect(res.title).toBe('Interstellar');
    expect(res.releaseYear).toBe(2014);
  });

  it('handles simple movie title without year', () => {
    const res = parseFilenameMetadata('MyHomeVideo.mp4');
    expect(res.kind).toBe('movie');
    expect(res.title).toBe('MyHomeVideo');
  });
});

