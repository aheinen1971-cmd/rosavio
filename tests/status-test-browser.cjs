const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

function playwright() {
  const candidates = [
    'playwright',
    path.resolve(path.dirname(process.execPath), '../node_modules/playwright'),
    path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
  ];
  for (const candidate of candidates) {
    let resolved;
    try { resolved = require.resolve(candidate); }
    catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
      continue;
    }
    return require(resolved);
  }
  throw new Error('Playwright fehlt. Im Projekt playwright installieren und npx playwright install chromium ausführen.');
}

function launch() {
  const { chromium } = playwright();
  const edge = process.platform === 'win32' &&
    [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
      .some(dir => dir && fs.existsSync(path.join(dir, 'Microsoft/Edge/Application/msedge.exe')));
  const channel = process.env.QA_BROWSER || (edge ? 'msedge' : undefined);
  return chromium.launch({ headless: true, channel });
}

// Mirror the complete Pages tree in memory. All external requests stay blocked.
const base = 'https://aheinen1971-cmd.github.io/rosavio/';
const root = fs.realpathSync(path.resolve(__dirname, '../docs'));
async function localSite(page, errors) {
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.href.startsWith(base)) return route.abort();
    const name = url.pathname.slice(new URL(base).pathname.length).replace(/\/$/, '/index.html');
    const file = path.resolve(root, name);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) ||
        !fs.realpathSync(file).startsWith(root + path.sep) || !fs.statSync(file).isFile()) {
      if (['document','script','stylesheet'].includes(request.resourceType()))
        errors.push('Missing local asset: ' + name);
      return route.abort();
    }
    return route.fulfill({ path: file });
  });
}
module.exports = { base, launch, localSite };
