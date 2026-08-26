import { BrowserManager } from '../apps/browser-worker/dist/browser/browser-manager.js';

async function inspect() {
  const providerId = 'chatgpt-web';
  const url = 'https://chatgpt.com';
  console.log('Opening browser for inspection...');
  const browserManager = new BrowserManager();
  const { context, page } = await browserManager.openSessionForProvider(providerId, url, true);

  console.log('Page URL:', page.url());
  await new Promise((r) => setTimeout(r, 4000));
  console.log('Page Title:', await page.title());

  const info = await page.evaluate(() => {
    const selectors = [
      '#prompt-textarea',
      'div[contenteditable="true"]',
      '[role="textbox"]',
      'textarea',
      'p[data-placeholder]',
      'p.placeholder',
      'button[data-testid="send-button"]',
      'button[aria-label*="Send"]',
      'button[data-testid*="send"]',
      'button[data-testid*="voice"]',
      'button[data-testid*="stop"]',
      '[data-message-author-role="assistant"]',
    ];

    const results = {};
    for (const sel of selectors) {
      const els = document.querySelectorAll(sel);
      results[sel] = {
        count: els.length,
        items: Array.from(els).slice(0, 3).map((e) => ({
          tag: e.tagName,
          id: e.id,
          className: e.className,
          role: e.getAttribute('role'),
          placeholder: e.getAttribute('placeholder') || e.getAttribute('data-placeholder'),
          testId: e.getAttribute('data-testid'),
          ariaLabel: e.getAttribute('aria-label'),
          innerText: (e.innerText || '').substring(0, 50),
          isContentEditable: e.isContentEditable,
          innerHTML: (e.innerHTML || '').substring(0, 100),
        })),
      };
    }
    return results;
  });

  console.log('DOM Results:', JSON.stringify(info, null, 2));
  await context.close();
}

inspect().catch(console.error);