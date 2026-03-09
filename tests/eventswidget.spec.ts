import { test, expect } from '@playwright/test';
import { EventsWidgetPage, Theme } from '../pages/EventsWidgetPage';

const TOPIC = 'Affiliate';
const TOPIC_ID = '10958';
const THEME: Theme = 'turquoise';
const SIZE = 400;

function parseIframe(html: string) {
  const cleaned = html.replace(/&amp;/g, '&');

  const src = cleaned.match(/src="([^"]+)"/i)?.[1];
  const width = cleaned.match(/width="([^"]+)"/i)?.[1];
  const height = cleaned.match(/height="([^"]+)"/i)?.[1];

  if (!src || !width || !height) {
    throw new Error(`Не удалось распарсить iframe из кода: ${cleaned}`);
  }
  return { src, width, height };
}

test.describe('3Snet Events Widget Builder', () => {
  test('генерация превью + проверка кода вставки + копирование', async ({ page, context }) => {
    test.setTimeout(120_000);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);

    const widget = new EventsWidgetPage(page);
    await widget.goto();
    await expect(widget.heading()).toBeVisible();

    await widget.selectTopic(TOPIC);
    await widget.setSize(SIZE, SIZE);
    await widget.chooseTheme(THEME);

    const embedHtml = await widget.getEmbedCode();
    const embed = parseIframe(embedHtml);

    const u = new URL(embed.src);
    expect(u.pathname).toContain('/widget-active-events/');
    expect(u.searchParams.get('theme')).toBe(THEME);
    expect(u.searchParams.get('event_type')).toContain(TOPIC_ID);

    expect(embed.width).toBe(String(SIZE));
    expect(embed.height).toBe(String(SIZE));

    await widget.generatePreviewAndWait(90_000);

    const preview = await widget.getPreviewIframeAttrs();
    expect(preview.src).toBe(embed.src);
    expect(preview.width).toBe(embed.width);
    expect(preview.height).toBe(embed.height);

    const clip = await widget.copyEmbedCodeAndReadClipboard();
    if (clip) {
      expect(clip).toContain('widget-active-events');
      expect(clip).toContain(`theme=${THEME}`);
      expect(clip).toContain(`event_type=${TOPIC_ID}`);
    } else {
      test.info().annotations.push({
        type: 'observation',
        description: 'Clipboard readText недоступен в текущем окружении.',
      });
    }
  });
});