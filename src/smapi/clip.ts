import type { ClipRange } from '../ids.js';
import type { V4Track } from '../relisten/types.js';
import { SmapiFault } from './respond.js';

// Keep the escaped path intact. V4 can return either the provider URL
// or the same recording already routed through the audio cache.
function recordingPath(raw: string): string {
  const url = URL.parse(raw);
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.search || url.hash) {
    throw new SmapiFault('Client.ItemNotFound', 'Invalid recording URL.');
  }

  const proxied = url.host === 'audio.relisten.net' || url.host === 'audio-bare.relisten.net';
  const path = proxied ? url.pathname : `/${url.host}${url.pathname}`;
  if (
    (!proxied && url.host !== 'archive.org' && url.host !== 'phish.in') ||
    !/^\/(archive\.org\/download|phish\.in|trey|jgb)\//.test(path) ||
    !/\.mp3$/i.test(path) ||
    /\/\/|%2[ef]|%5c/i.test(path)
  ) {
    throw new SmapiFault('Client.ItemNotFound', 'Unsupported recording path.');
  }
  return path;
}

export function clipUrl({ startMs, endMs }: ClipRange, track: V4Track) {
  if (!track.mp3_url || track.duration == null || endMs > track.duration * 1000) {
    throw new SmapiFault('Client.ItemNotFound', 'Clip is outside the recording or has no MP3.');
  }
  return `https://audio-bare.relisten.net/clips/v1${recordingPath(track.mp3_url)}/${startMs}-${endMs}.mp3`;
}
