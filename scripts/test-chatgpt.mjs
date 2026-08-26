import { BrowserManager } from '../apps/browser-worker/dist/browser/browser-manager.js';

async function testChatGPT() {
  const providerId = 'chatgpt-web';
  const url = 'https://chatgpt.com';
  console.log('Opening persistent browser context...');
  const browserManager = new BrowserManager();
  // headless: false so Cloudflare doesn't trigger
  const { context, page } = await browserManager.openSessionForProvider(providerId, url, false);

  console.log('Page URL:', page.url());
  await page.waitForLoadState('domcontentloaded');
  await new Promise((r) => setTimeout(r, 4000));
  console.log('Page Title:', await page.title());

  // Test finding and typing into the input box
  const dump = await page.evaluate(() => {
    // Search for all elements that could be input
    const all = Array.from(document.querySelectorAll('*'));
    const candidates = all.filter(el => {
      const tag = el.tagName.toLowerCase();
      const isCE = el.isContentEditable;
      const role = el.getAttribute('role');
      const id = el.id;
      const placeholder = el.getAttribute('placeholder') || el.getAttribute('data-placeholder');
      const testId = el.getAttribute('data-testid');
      return isCE || tag === 'textarea' || role === 'textbox' || (id && id.includes('prompt')) || (testId && testId.includes('input')) || (placeholder && placeholder.includes('Ask'));
    }).map(e => ({
      tag: e.tagName,
      id: e.id,
      className: e.className,
      role: e.getAttribute('role'),
      placeholder: e.getAttribute('placeholder') || e.getAttribute('data-placeholder'),
      testId: e.getAttribute('data-testid'),
      isCE: e.isContentEditable,
      outerHTML: e.outerHTML.substring(0, 200)
    }));

    // Search for buttons
    const buttons = Array.from(document.querySelectorAll('button, [role="button"]')).map(b => ({
      tag: b.tagName,
      testId: b.getAttribute('data-testid'),
      ariaLabel: b.getAttribute('aria-label'),
      text: (b.innerText || '').trim(),
      disabled: b.disabled || b.getAttribute('aria-disabled') === 'true',
      outerHTML: b.outerHTML.substring(0, 150)
    }));

    return { candidates, buttons: buttons.slice(0, 15) };
  });

  console.log('Found Candidates:', JSON.stringify(dump.candidates, null, 2));
  console.log('Found Buttons:', JSON.stringify(dump.buttons, null, 2));

  await context.close();
}

testChatGPT().catch(console.error);