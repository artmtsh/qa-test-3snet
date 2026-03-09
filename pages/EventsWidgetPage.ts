import { expect, Locator, Page } from '@playwright/test';

const SAFE_PAGE_CLICK = { x: 5, y: 5 };

export type Theme = 'blue' | 'green' | 'turquoise' | 'purple';

export class EventsWidgetPage {
  private readonly form: Locator;

  constructor(private readonly page: Page) {
    this.form = page.locator('form.constructor__form');
  }

  async goto() {
    await this.page.goto('/eventswidget/', { waitUntil: 'domcontentloaded' });
    await expect(this.form).toBeVisible();
    await this.form.scrollIntoViewIfNeeded();
  }

  heading(): Locator {
    return this.page.getByRole('heading', { name: 'Начните создавать свой календарь мероприятий!' });
  }

  async selectTopic(topicText: string) {
    const select = this.topicSelect();
    const control = select.locator('.checkselect-control').first();
    const popup = select.locator('.checkselect-popup').first();

    await control.click();
    await expect(popup).toBeVisible();

    const label = popup.locator('label.custom-checkbox', { hasText: topicText }).first();
    const checkbox = label.locator('input[type="checkbox"][name="type"]').first();

    if (!(await checkbox.isChecked())) {
      // input может быть перекрыт, поэтому кликаем по тексту/лейблу
      const text = label.locator('span').filter({ hasText: topicText }).first();
      await text.click().catch(async () => checkbox.setChecked(true, { force: true }));
      await expect(checkbox).toBeChecked();
    }

    // dropdown не закрывается сам - закрываем кликом в “пустое место”
    await this.page.mouse.click(SAFE_PAGE_CLICK.x, SAFE_PAGE_CLICK.y);
    await expect(popup).toBeHidden();
  }

  async setSize(widthPx: number, heightPx: number) {
    await this.setRange('#width-range', widthPx);
    await this.setRange('#height-range', heightPx);
  }

  async chooseTheme(theme: Theme) {
    const step4 = this.step(4);
    await step4.scrollIntoViewIfNeeded();

    const input = step4.locator(`input[type="radio"][name="theme"][value="${theme}"]`).first();
    const label = input.locator('xpath=ancestor::label[contains(@class,"radio")][1]');
    await label.locator('.theme-round').first().click();

    await expect(input).toBeChecked();
  }

  embedCodeTextarea(): Locator {
    return this.form.locator('#code').first();
  }

  async getEmbedCode(): Promise<string> {
    const code = this.embedCodeTextarea();
    await expect(code).toBeVisible();
    return await code.evaluate((el) => (el as HTMLTextAreaElement).value);
  }

  async generatePreviewAndWait(timeoutMs = 90_000) {
    const btn = this.previewButton();
    await btn.scrollIntoViewIfNeeded();

    await expect(btn).toHaveText(/Сгенерировать превью/i, { timeout: 10_000 });
    await btn.click();

    await this.waitPreviewButtonCycle(timeoutMs);

    const iframe = this.previewIframe();
    await expect(iframe).toBeVisible({ timeout: timeoutMs });
    await expect(iframe).toHaveAttribute('src', /widget-active-events/, { timeout: timeoutMs });

    await expect(
      this.page.frameLocator('#preview iframe[id="3snet-frame"]').locator('body')
    ).toBeVisible({ timeout: timeoutMs });
  }

  async getPreviewIframeAttrs() {
    const iframe = this.previewIframe();
    return {
      src: await iframe.getAttribute('src'),
      width: await iframe.getAttribute('width'),
      height: await iframe.getAttribute('height'),
    };
  }

  async copyEmbedCodeAndReadClipboard(): Promise<string | null> {
    const copyBtn = this.form.locator('#code-copy-button').first();
    await copyBtn.click();

    try {
      return await this.page.evaluate(async () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const nav: any = navigator;
        return nav.clipboard?.readText ? await nav.clipboard.readText() : null;
      });
    } catch {
      return null;
    }
  }

  // ---------- private helpers ----------

  private step(stepNumber: number): Locator {
    return this.form.locator('.constructor__step').filter({ hasText: `Шаг ${stepNumber}` }).first();
  }

  private topicSelect(): Locator {
    return this.step(1).locator('.checkselect').first();
  }

  private previewButton(): Locator {
    return this.form.locator('.constructor__preview button').first();
  }

  private previewIframe(): Locator {
    return this.form.locator('#preview iframe[id="3snet-frame"]').first();
  }

  private async setRange(selector: string, value: number) {
    const loc = this.form.locator(selector).first();
    await expect(loc).toBeVisible();

    await loc.evaluate((el, v) => {
      const input = el as HTMLInputElement;
      input.value = String(v);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  }

  private async waitPreviewButtonCycle(timeoutMs: number) {
    const btn = this.previewButton();
    await expect(btn).toHaveText(/Загрузка/i, { timeout: 10_000 }).catch(() => {});
    await expect(btn).toHaveText(/Сгенерировать превью/i, { timeout: timeoutMs });
    await expect(btn).toBeEnabled({ timeout: timeoutMs });
  }
}