import { describe, expect, it } from 'vitest';
import type { VideoMatch } from '../../src/api/types';
import { notMapped } from '../../src/library/videos';

const video = (title: string, channel = 'Someone', songTitle = title, songArtist = channel): VideoMatch =>
  ({ videoId: title.replace(/\W/g, '').slice(0, 11), title, channel, songTitle, songArtist });

describe('notMapped', () => {
  const oneDance = { title: 'One Dance (feat. WizKid & Kyla)', artist: 'Drake' };

  it("leaves out every upload of a mapped song, and keeps other songs of the name", () => {
    const found = [
      video('Drake - One Dance ft. Wizkid & Kyla', 'DrakeVEVO'),
      video('One Dance (Lyrics)', 'Lyric Vibes'),
      video('One Dance - acoustic cover', 'Coverist'),
      video('Metallica: One (Official Music Video)', 'Metallica'),
      video('U2 - One', 'U2VEVO'),
    ];
    expect(notMapped(found, [oneDance]).map((v) => v.title)).toEqual(['Metallica: One (Official Music Video)', 'U2 - One']);
  });

  it('a one-word title is the song only with its artist named', () => {
    const coffin = { title: 'Coffin', artist: 'Jessie Murph, Polo G' };
    const found = [video('Jessie Murph - Coffin (Official Video)', 'Jessie Murph'), video('Coffin Dance (Official Music Video)', 'Vicetone')];
    expect(notMapped(found, [coffin]).map((v) => v.title)).toEqual(['Coffin Dance (Official Music Video)']);
  });

  it('keeps everything when nothing is mapped', () => {
    const found = [video('One Dance (Lyrics)')];
    expect(notMapped(found, [])).toEqual(found);
  });
});
