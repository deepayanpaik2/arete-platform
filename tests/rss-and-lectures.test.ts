import { describe, it, expect, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  htmlToCleanParagraphs,
  mapCategoryToRssVertical,
  parseRssOrAtomXml,
} from '../src/lib/rss';

describe('RSS parser and feed helpers', () => {
  it('strips HTML noise and preserves readable paragraphs', () => {
    const html =
      '<script>alert(1)</script><p>First detailed paragraph explaining constitutional structure cleanly.</p><p>Second paragraph covering legislative powers and checks.</p>';
    const paras = htmlToCleanParagraphs(html);
    expect(paras).toHaveLength(2);
    expect(paras[0]).toContain('First detailed paragraph');
    expect(paras[1]).toContain('Second paragraph');
  });

  it('parses RSS 2.0 items with CDATA and calculates word count cleanly', () => {
    const xml = `<?xml version="1.0"?>
      <rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
        <channel>
          <item>
            <title><![CDATA[Fiscal Discipline & Capital Expenditure]]></title>
            <link>https://www.thehindu.com/business/test-article.ece</link>
            <pubDate>Mon, 07 Dec 2026 10:00:00 GMT</pubDate>
            <content:encoded><![CDATA[<p>Capital expenditure builds long-term productive infrastructure across transport and energy.</p><p>Fiscal deficit targets balance investment growth with macroeconomic stability.</p>]]></content:encoded>
          </item>
        </channel>
      </rss>`;

    const parsed = parseRssOrAtomXml(xml, {
      id: 'the-hindu-business',
      name: 'The Hindu — Economy & Finance',
      url: 'https://www.thehindu.com/business/feeder/default.rss',
      vertical: 'finance',
    });

    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe('Fiscal Discipline & Capital Expenditure');
    expect(parsed[0].paragraphs).toHaveLength(2);
    expect(parsed[0].wordCount).toBeGreaterThan(15);
    expect(parsed[0].vertical).toBe('finance');
  });

  it('maps curriculum categories to relevant RSS verticals', () => {
    expect(mapCategoryToRssVertical('AN', 'india')).toBe('india');
    expect(mapCategoryToRssVertical('AO', 'sports')).toBe('sports');
    expect(mapCategoryToRssVertical('K', 'general')).toBe('finance');
    expect(mapCategoryToRssVertical('H', 'general')).toBe('tech');
  });
});
