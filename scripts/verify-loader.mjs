import {chromium} from '@playwright/test';
import {writeFileSync} from 'node:fs';

const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:3010';
const browser = await chromium.launch({args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']});
const errors = [];
const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
const page = await ctx.newPage();
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto(BASE + '/', {waitUntil: 'load'});
await page.waitForTimeout(500);
const landing = await page.evaluate(() => ({
  fraunces: document.fonts.check('700 32px Fraunces'),
  manrope: document.fonts.check('400 16px Manrope'),
  navFont: getComputedStyle(document.querySelector('.topbar nav')).fontSize,
  navGap: getComputedStyle(document.querySelector('.topbar nav')).gap,
  header: document.querySelector('.topbar').offsetHeight,
  navVisible: getComputedStyle(document.querySelector('#main-nav')).display,
}));
console.log('landing', JSON.stringify(landing));
await page.screenshot({path: 'test-results/loader-landing.png'});

const clickAt = Date.now();
await page.click('#main-nav a[href="/shop"]');
await page.waitForTimeout(200);
const during = await page.evaluate(() => ({
  overlay: !!document.querySelector('#marea-water-loader'),
  on: document.querySelector('#marea-water-loader')?.classList.contains('is-on'),
}));
console.log('click loader', JSON.stringify(during));
await page.waitForURL('**/shop', {timeout: 5000});
await page.waitForTimeout(150);
const shopLoader = await page.evaluate(() => {
  const loader = document.querySelector('#marea-water-loader');
  const bar = loader?.querySelector('.mwl-bar i');
  const title = loader?.querySelector('.mwl-title');
  return {
    overlay: !!loader,
    webgl: loader?.classList.contains('is-webgl'),
    canvas: !!loader?.querySelector('canvas'),
    title: title?.textContent,
    hiddenMain: getComputedStyle(document.querySelector('#main')).opacity,
    bar: bar ? getComputedStyle(bar).transform : null,
    titleOpacity: title ? getComputedStyle(title).opacity : null,
  };
});
console.log('shop loader', JSON.stringify(shopLoader));
await page.screenshot({path: 'test-results/loader-splash-shop.png'});
await page.waitForFunction(() => !document.querySelector('#marea-water-loader'), null, {timeout: 9000});
const splashMs = Date.now() - clickAt;
console.log('click to shop ready (ms)', splashMs, 'single-run expected < 4000');
await page.waitForTimeout(350);
const shop = await page.evaluate(() => ({
  done: sessionStorage.getItem('marea-water-done'),
  cards: document.querySelectorAll('.product-card').length,
  rows: document.querySelectorAll('.market-row').length,
  collections: document.querySelectorAll('.market-collection').length,
  photos: document.querySelectorAll('.sea-photo').length,
  fish: document.querySelectorAll('.sea-fish').length,
  bubbles: document.querySelectorAll('.market-bubble').length,
  revealReady: document.querySelector('.market-catalog')?.classList.contains('reveal-ready'),
  firstRowIn: document.querySelector('.market-row')?.classList.contains('is-inview'),
  navFont: getComputedStyle(document.querySelector('.nav-links')).fontSize,
  overflowX: document.documentElement.scrollWidth > innerWidth,
  hScroll: document.documentElement.scrollWidth + '/' + innerWidth,
}));
console.log('shop', JSON.stringify(shop));
await page.screenshot({path: 'test-results/shop-desktop-top.png'});
await page.evaluate(() => document.querySelectorAll('.market-row')[1]?.scrollIntoView({block: 'center', behavior: 'instant'}));
await page.waitForTimeout(1400);
const rowReveal = await page.evaluate(() => ({
  scrollY,
  rowTop: document.querySelectorAll('.market-row')[1]?.getBoundingClientRect().top,
  rowIn: document.querySelectorAll('.market-row')[1]?.classList.contains('is-inview'),
  rowOpacity: getComputedStyle(document.querySelectorAll('.market-row')[1]).opacity,
  firstRowIn: document.querySelectorAll('.market-row')[0]?.classList.contains('is-inview'),
}));
console.log('reveal', JSON.stringify(rowReveal));
await page.screenshot({path: 'test-results/shop-desktop-rows.png'});

// Repeat navigation must skip the loader.
await page.goto(BASE + '/', {waitUntil: 'load'});
await page.waitForTimeout(300);
await page.click('#main-nav a[href="/shop"]');
await page.waitForURL('**/shop', {timeout: 5000});
await page.waitForTimeout(350);
console.log('repeat loader present:', await page.evaluate(() => !!document.querySelector('#marea-water-loader')));

// Mobile direct visit.
const mctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 2});
const mp = await mctx.newPage();
mp.on('pageerror', e => errors.push('mobile pageerror: ' + e.message));
await mp.goto(BASE + '/shop', {waitUntil: 'domcontentloaded'});
await mp.waitForTimeout(900);
console.log('mobile loader', JSON.stringify(await mp.evaluate(() => ({
  overlay: !!document.querySelector('#marea-water-loader'),
  webgl: document.querySelector('#marea-water-loader')?.classList.contains('is-webgl'),
  hScroll: document.documentElement.scrollWidth + '/' + innerWidth,
  canvasSize: (() => { const c = document.querySelector('#marea-water-loader canvas'); return c ? c.width + 'x' + c.height : null; })(),
}))));
await mp.screenshot({path: 'test-results/loader-splash-mobile.png'});
await mp.waitForFunction(() => !document.querySelector('#marea-water-loader'), null, {timeout: 9000});
await mp.waitForTimeout(400);
console.log('mobile shop', JSON.stringify(await mp.evaluate(() => ({
  hScroll: document.documentElement.scrollWidth + '/' + innerWidth,
  navDisplay: getComputedStyle(document.querySelector('.nav-links')).display,
  photos: document.querySelectorAll('.sea-photo').length,
}))));
await mp.screenshot({path: 'test-results/shop-mobile-top.png'});

// Reduced motion must skip the loader and keep content visible.
const rctx = await browser.newContext({viewport: {width: 1280, height: 800}, reducedMotion: 'reduce'});
const rp = await rctx.newPage();
rp.on('pageerror', e => errors.push('reduced pageerror: ' + e.message));
await rp.goto(BASE + '/shop', {waitUntil: 'load'});
await rp.waitForTimeout(500);
console.log('reduced motion', JSON.stringify(await rp.evaluate(() => ({
  overlay: !!document.querySelector('#marea-water-loader'),
  mainOpacity: getComputedStyle(document.querySelector('#main')).opacity,
  rowVisible: getComputedStyle(document.querySelector('.market-row')).opacity,
}))));
writeFileSync('test-results/loader-errors.json', JSON.stringify(errors, null, 2));
console.log('errors', JSON.stringify(errors));
await browser.close();
