import assert from 'node:assert/strict';
import { accessSync } from 'node:fs';
import * as nodeModule from 'node:module';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  getFallbackSwatch,
  pickFocusGlow,
  pickTileBg,
  resolveBrandId,
} from './appTheme.ts';
import type { YouTubeFeedItem } from './types.ts';

function registerTsExtensionResolver(): void {
  const resolveSync = (specifier: string, parentURL?: string): string | null => {
    if (!specifier.startsWith('.') || !parentURL) return null;
    for (const ext of ['.ts', '.tsx']) {
      try {
        const resolved = new URL(specifier + ext, parentURL).href;
        accessSync(fileURLToPath(resolved));
        return resolved;
      } catch {
        // Try next extension
      }
    }
    return null;
  };

  if (typeof nodeModule.registerHooks === 'function') {
    nodeModule.registerHooks({
      resolve(specifier, context, nextResolve) {
        try {
          return nextResolve(specifier, context);
        } catch (err) {
          const resolved = resolveSync(specifier, context.parentURL);
          if (resolved) return nextResolve(resolved, context);
          throw err;
        }
      },
    });
    return;
  }

  const hookSource = `
    import { accessSync } from 'node:fs';
    import { fileURLToPath } from 'node:url';
    export async function resolve(specifier, context, next) {
      try {
        return await next(specifier, context);
      } catch (err) {
        if (specifier.startsWith('.') && context.parentURL) {
          for (const ext of ['.ts', '.tsx']) {
            try {
              const url = new URL(specifier + ext, context.parentURL).href;
              accessSync(fileURLToPath(url));
              return await next(specifier + ext, context);
            } catch {}
          }
        }
        throw err;
      }
    }
  `;
  nodeModule.register(`data:text/javascript,${encodeURIComponent(hookSource)}`);
}

registerTsExtensionResolver();

const { buildYouTubeSignature, parseAtomXml } = await import('./youtubeService.ts');

interface MinimalXmlNode {
  textContent: string;
  getElementsByTagName: (tag: string) => MinimalXmlNode[];
  getElementsByTagNameNS: (_ns: string, localName: string) => MinimalXmlNode[];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function makeXmlNode(fragment: string): MinimalXmlNode {
  const stripped = fragment.replace(/<[^>]+>/g, '').trim();
  const findByPattern = (tagPattern: string): MinimalXmlNode[] => {
    const regex = new RegExp(`<${tagPattern}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagPattern}>`, 'g');
    const matches: MinimalXmlNode[] = [];
    let match: RegExpExecArray | null;
    while ((match = regex.exec(fragment)) !== null) {
      matches.push(makeXmlNode(match[1]));
    }
    return matches;
  };

  return {
    textContent: stripped,
    getElementsByTagName(tag: string) {
      return findByPattern(escapeRegex(tag));
    },
    getElementsByTagNameNS(_ns: string, localName: string) {
      return findByPattern(`(?:[A-Za-z0-9_-]+:)?${escapeRegex(localName)}`);
    },
  };
}

describe('appTheme', () => {
  it('resolves branded packages case-insensitively and returns null for unknown apps', () => {
    assert.equal(resolveBrandId('__live_tv__'), 'live_tv');
    assert.equal(resolveBrandId('__LIVE_TV__'), 'live_tv');
    assert.equal(resolveBrandId('com.google.android.youtube.tv'), 'youtube');
    assert.equal(resolveBrandId('COM.GOOGLE.ANDROID.YOUTUBE'), 'youtube');
    assert.equal(resolveBrandId('com.bstar.intl'), 'bstation');
    assert.equal(resolveBrandId('TV.DANMAKU.BILI'), 'bstation');
    assert.equal(resolveBrandId('org.videolan.vlc'), 'vlc');
    assert.equal(resolveBrandId('com.android.vending'), 'play_store');
    assert.equal(resolveBrandId('com.netflix.ninja'), 'netflix');
    assert.equal(resolveBrandId('com.example.customapp'), null);
  });

  it('returns exact brand backgrounds and banner overrides in pickTileBg', () => {
    assert.equal(pickTileBg('com.google.android.youtube.tv', true), 'bg-[#0f172a]');
    assert.equal(pickTileBg('com.example.customapp', true), 'bg-[#0f172a]');

    assert.equal(pickTileBg('__LIVE_TV__'), 'bg-gradient-to-br from-[#2563eb] to-[#1e3a8a]');
    assert.equal(pickTileBg('com.google.android.youtube.tv'), 'bg-white');
    assert.equal(pickTileBg('com.android.vending'), 'bg-white');
    assert.equal(pickTileBg('com.bstar.intl'), 'bg-gradient-to-br from-[#0284c7] to-[#075985]');
    assert.equal(pickTileBg('tv.danmaku.bili'), 'bg-gradient-to-br from-[#0284c7] to-[#075985]');
    assert.equal(pickTileBg('org.videolan.vlc'), 'bg-gradient-to-br from-[#ea580c] to-[#9a3412]');
    assert.equal(pickTileBg('com.netflix.ninja'), 'bg-[#141414]');

    assert.equal(
      pickTileBg('COM.NETFLIX.NINJA'),
      pickTileBg('com.netflix.ninja')
    );
  });

  it('returns exact brand focus glows and matches fallback swatches', () => {
    assert.equal(pickFocusGlow('__live_tv__'), 'rgba(59, 130, 246, 0.52)');
    assert.equal(pickFocusGlow('COM.GOOGLE.ANDROID.YOUTUBE.TV'), 'rgba(239, 68, 68, 0.52)');
    assert.equal(pickFocusGlow('com.bstar.intl'), 'rgba(14, 165, 233, 0.52)');
    assert.equal(pickFocusGlow('org.videolan.vlc'), 'rgba(249, 115, 22, 0.52)');
    assert.equal(pickFocusGlow('com.android.vending'), 'rgba(16, 185, 129, 0.48)');
    assert.equal(pickFocusGlow('com.netflix.ninja'), 'rgba(220, 38, 38, 0.5)');

    const customPkg = 'org.example.MediaPlayer';
    assert.equal(pickTileBg(customPkg), getFallbackSwatch(customPkg).bg);
    assert.equal(pickFocusGlow(customPkg), getFallbackSwatch(customPkg).glow);
  });

  it('getFallbackSwatch is deterministic and case-insensitive', () => {
    const first = getFallbackSwatch('com.Example.App');
    const second = getFallbackSwatch('com.Example.App');
    const upper = getFallbackSwatch('COM.EXAMPLE.APP');
    const empty = getFallbackSwatch('');

    assert.deepEqual(first, second);
    assert.deepEqual(first, upper);
    assert.ok(first.bg.startsWith('bg-gradient-to-br'));
    assert.ok(first.glow.startsWith('rgba('));
    assert.ok(empty.bg.startsWith('bg-gradient-to-br'));
  });
});

describe('youtubeService pure helpers', () => {
  const originalDomParser = globalThis.DOMParser;

  after(() => {
    globalThis.DOMParser = originalDomParser;
  });

  it('buildYouTubeSignature encodes id, published timestamp, and title in order', () => {
    assert.equal(buildYouTubeSignature([]), '');

    const items: YouTubeFeedItem[] = [
      {
        id: 'UC1:vid1',
        videoId: 'vid1',
        title: 'First Video',
        channelName: 'Channel One',
        channelId: 'UC1',
        thumbnail: 'https://i.ytimg.com/vi/vid1/mqdefault.jpg',
        published: '2026-01-01T00:00:00Z',
        url: 'https://www.youtube.com/watch?v=vid1',
      },
      {
        id: 'UC2:vid2',
        videoId: 'vid2',
        title: 'Second Video',
        channelName: 'Channel Two',
        channelId: 'UC2',
        thumbnail: 'https://i.ytimg.com/vi/vid2/mqdefault.jpg',
        published: '2026-01-02T00:00:00Z',
        url: 'https://www.youtube.com/watch?v=vid2',
      },
    ];

    const sig = buildYouTubeSignature(items);
    assert.equal(
      sig,
      'UC1:vid1:2026-01-01T00:00:00Z:First Video|UC2:vid2:2026-01-02T00:00:00Z:Second Video'
    );
    assert.notEqual(
      sig,
      buildYouTubeSignature([{ ...items[0], title: 'Updated Video' }, items[1]])
    );
  });

  it('parseAtomXml extracts entries, honors maxItems, skips incomplete entries, and handles errors', () => {
    globalThis.DOMParser = class {
      parseFromString(xml: string) {
        return makeXmlNode(xml) as unknown as Document;
      }
    } as typeof DOMParser;

    const xml = `
      <feed>
        <entry>
          <yt:videoId>abc123</yt:videoId>
          <title>Review TV Box</title>
          <published>2026-02-01T10:00:00Z</published>
          <author><name>Gadget Channel</name></author>
        </entry>
        <entry>
          <media:videoId>def456</media:videoId>
          <title>Missing Author Fallback</title>
          <published>2026-02-02T10:00:00Z</published>
        </entry>
        <entry>
          <yt:videoId>noTitle</yt:videoId>
          <title>   </title>
        </entry>
        <entry>
          <yt:videoId>ghi789</yt:videoId>
          <title>Exceeds Limit</title>
        </entry>
      </feed>
    `;

    const parsed = parseAtomXml(xml, 'UC_TEST', 3);
    assert.deepEqual(parsed, [
      {
        id: 'UC_TEST:abc123',
        videoId: 'abc123',
        title: 'Review TV Box',
        channelName: 'Gadget Channel',
        channelId: 'UC_TEST',
        thumbnail: 'https://i.ytimg.com/vi/abc123/mqdefault.jpg',
        published: '2026-02-01T10:00:00Z',
        url: 'https://www.youtube.com/watch?v=abc123',
      },
      {
        id: 'UC_TEST:def456',
        videoId: 'def456',
        title: 'Missing Author Fallback',
        channelName: 'YouTube',
        channelId: 'UC_TEST',
        thumbnail: 'https://i.ytimg.com/vi/def456/mqdefault.jpg',
        published: '2026-02-02T10:00:00Z',
        url: 'https://www.youtube.com/watch?v=def456',
      },
    ]);

    globalThis.DOMParser = class {
      parseFromString(): Document {
        throw new Error('Malformed XML');
      }
    } as typeof DOMParser;

    assert.deepEqual(parseAtomXml('<broken>', 'UC_TEST', 4), []);
  });
});
