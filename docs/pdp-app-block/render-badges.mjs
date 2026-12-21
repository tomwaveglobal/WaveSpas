import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/tomjeffrey/golocal/node_modules/playwright');
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ deviceScaleFactor: 4 });
await p.goto('file://' + process.argv[2] + '/badges.html');
await p.locator('.wf-app__stores').screenshot({ path: process.argv[2] + '/badges.png', omitBackground: true });
await b.close();
