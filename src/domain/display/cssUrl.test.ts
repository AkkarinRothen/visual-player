import { describe, expect, it } from 'vitest';
import { DEMO_BG_FOREST } from '../../assets/demoArtwork';
import { toCssUrl } from './cssUrl';

describe('toCssUrl', () => {
  it('entrecomilla los mapas SVG de demostración, que contienen paréntesis', () => {
    expect(DEMO_BG_FOREST).toMatch(/[()]/);
    expect(toCssUrl(DEMO_BG_FOREST)).toBe(`url("${DEMO_BG_FOREST}")`);
  });

  it('escapa comillas y devuelve none sin URL', () => {
    expect(toCssUrl('https://x.test/a"b.png')).toBe('url("https://x.test/a%22b.png")');
    expect(toCssUrl('')).toBe('none');
    expect(toCssUrl(null)).toBe('none');
  });
});
