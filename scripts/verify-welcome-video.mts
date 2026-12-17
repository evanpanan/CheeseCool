// Run against a local Next.js server with a Chromium build supporting H.264.
// BASE_URL=http://127.0.0.1:3341 node --import tsx scripts/verify-welcome-video.mts
import assert from 'node:assert/strict';
import {checkHeader} from './check-header.mts';
import puppeteer from 'puppeteer-core';

const base = process.env.BASE_URL || 'http://127.0.0.1:3341';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox']
});
const film = 'video.welcome-film-video';
const movedStars = '.welcome-sky i[style*="--dx"]';
const play = 'button[aria-label="播放宣传片"]';
const pause = 'button[aria-label="暂停宣传片"]';
const login = 'a[href="/login"]';

try {
  for (const width of [1280, 390, 320]) {
    const page = await browser.newPage();
    const reduced = width === 320;
    const skyState = () => page.$eval('.welcome-sky', sky => {
      const animations = sky.getAnimations({subtree:true}).filter(animation => animation instanceof CSSAnimation);
      return {
        running: animations.filter(animation => animation.playState === 'running').length,
        total: animations.length
      };
    });
    const touch = width < 720;
    const controls = (shown: boolean) => page.waitForFunction(expected =>
      getComputedStyle(document.querySelector('.welcome-film-tools')!).opacity === (expected ? '1' : '0'),
      {}, shown);
    const checkTouchFilm = async () => {
      const clean = await page.$eval('.welcome-film', frame => {
        const video = frame.querySelector('video')!.getBoundingClientRect();
        const [target, ...others] = Array.from(frame.querySelectorAll('button'));
        const box = target.getBoundingClientRect();
        return Math.abs(box.width-video.width)<1 && Math.abs(box.height-video.height)<1
          && getComputedStyle(target,'::before').display==='none'
          && getComputedStyle(target.querySelector('svg')!).display==='none'
          && others.every(button => !button.getClientRects().length);
      });
      assert(clean, 'Only the video-sized play/pause target should remain, without any overlay icons');
    };
    await page.setViewport({width, height: width === 320 ? 568 : 844, isMobile: touch, hasTouch: touch});
    await page.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference'}]);
    await page.goto(base, {waitUntil: 'networkidle2'});
    await page.waitForSelector(film, {visible: true});
    await checkHeader(page);
    if (touch) {
      assert(await page.$eval(film, el => {
        const rect=el.getBoundingClientRect();
        return rect.top >= document.querySelector('.welcome-header')!.getBoundingClientRect().bottom
          && rect.bottom <= document.querySelector('.welcome-copy')!.getBoundingClientRect().top
          && document.querySelector('.welcome-primary')!.getBoundingClientRect().bottom <= innerHeight;
      }), 'On phones the film comes before the headline and the CTA fits on the first screen');
      await checkTouchFilm();
    } else await controls(false);
    const layout = await page.$eval(film, el => {
      const video = el as HTMLVideoElement;
      const rect = video.getBoundingClientRect();
      return {
        valid: video.muted && video.playsInline && video.loop && !video.controls
          && video.src.endsWith('/cheesecool-universe-v4.mp4')
          && video.poster.endsWith('/cheesecool-universe-v4.webp'),
        fits: rect.left >= 0 && rect.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth,
        ratio: rect.width / rect.height
      };
    });
    assert(layout.valid && layout.fits && Math.abs(layout.ratio - 16 / 9) < 0.02, JSON.stringify(layout));
    assert(await page.$('.welcome-header ' + login));
    assert(await page.$('main ' + login));
    assert.equal(await page.$('.welcome-swap,.product-demo'), null);
    const lineDelays = await page.$$eval('.welcome-copy h1>span', lines =>
      lines.map(line => parseFloat(getComputedStyle(line).animationDelay)));
    if (reduced) assert.deepEqual(lineDelays, [0, 0]);
    else assert(lineDelays[1] > lineDelays[0], 'Headline arrives one line at a time');
    if (!reduced) {
      await page.waitForSelector('.welcome-film[data-playing=true]');
      assert((await skyState()).running > 1, 'Light theme has an animated sky');
    }
    if (!touch) {
      await page.hover('.welcome-copy h1');
      assert.equal(await page.$eval('.welcome-replay', trail => getComputedStyle(trail).animationName), 'cross-arc');
      await page.hover(film);
      await controls(true);
      await page.mouse.move(440, 390);
      await controls(false);
      const nearbyStar = await page.waitForSelector(movedStars);
      assert(nearbyStar);
      assert(await page.$eval('.welcome-cloud', cloud =>
        !cloud.hasAttribute('style') && getComputedStyle(cloud, '::after').content === 'none'
      ), 'Pointer movement leaves the nebula untouched');
      assert(await page.$$eval(movedStars, stars => stars.every(star => {
        const matrix = new DOMMatrix(getComputedStyle(star, '::before').transform);
        const style = (star as HTMLElement).style;
        const distance = Math.hypot(parseFloat(style.getPropertyValue('--dx')), parseFloat(style.getPropertyValue('--dy')));
        return distance <= 15 && matrix.a === 1 && matrix.d === 1;
      })), 'Nearby stars move slightly without enlarging');
      await page.mouse.move(5, 5);
      await page.waitForFunction(star =>
        !(star as HTMLElement).style.getPropertyValue('--dx') && new DOMMatrix(getComputedStyle(star, '::before').transform).isIdentity,
        {}, nearbyStar);
      await page.focus('.welcome-primary');
      await page.keyboard.press('Tab');
      await controls(true);
      await page.keyboard.press('Tab', {delay: 20});
      assert(await page.$('.welcome-film-tools :focus-visible'));
    } else {
      await page.touchscreen.tap(20, 70);
      assert.equal(await page.$(movedStars), null);
    }
    await page.click('.welcome-header .appearance-switch');
    await page.waitForSelector('html[data-theme=dark] .welcome-sky', {visible: true});
    await checkHeader(page);
    if (reduced) {
      assert(await page.$eval(film, el => (el as HTMLVideoElement).paused), 'Reduced motion should keep the poster still');
      await page.tap('.welcome-film');
    }
    await page.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 0.2);
    const sky = await skyState();
    if (reduced) assert.equal(sky.total, 0, 'Explicit film playback still respects reduced motion for the sky');
    else assert(sky.running > 1, 'The nebula and stars move in dark mode');
    if (touch) await page.tap('.welcome-film');
    else await page.click(pause);
    await page.waitForSelector(play, {visible: true});
    if (touch) await checkTouchFilm();
    const pausedAt = await page.$eval(film, el => (el as HTMLVideoElement).currentTime);
    await page.setViewport({width, height: 800, isMobile: touch, hasTouch: touch});
    await page.waitForNetworkIdle();
    assert.equal((await skyState()).running, 0, 'Pausing the film holds the sky still');
    assert(await page.$eval(film, (el, at) => {
      const v = el as HTMLVideoElement;
      return v.paused && Math.abs(v.currentTime - at) < 0.05;
    }, pausedAt), 'Explicit pause should survive a resize');
    if (touch) await page.tap('.welcome-film');
    else await page.click(play);
    await page.waitForFunction(at => (document.querySelector('video')?.currentTime ?? 0) > at + 0.1, {}, pausedAt);
    assert.equal((await skyState()).running, sky.running);
    if (width === 1280) {
      await page.click('button[aria-label="打开配乐"]');
      await page.waitForFunction(() => document.querySelector('video')?.muted === false);
      await page.click('button[aria-label="静音"]');
      await page.waitForFunction(() => document.querySelector('video')?.muted === true);
      await page.click('button[aria-label="全屏观看"]');
      await page.waitForSelector('button[aria-label="退出全屏"]');
      assert.equal((await skyState()).running, 0, 'Fullscreen suspends background motion');
      await page.waitForFunction(() => {
        const frame = document.querySelector('.welcome-film')!.getBoundingClientRect();
        return frame.width === innerWidth && frame.height === innerHeight;
      });
      await page.click('button[aria-label="退出全屏"]');
      await page.waitForSelector('button[aria-label="全屏观看"]');
      await page.mouse.move(210, 280);
      await controls(false);
      await page.waitForSelector(movedStars);
      await page.emulateMediaFeatures([{name:'prefers-reduced-motion', value:'reduce'}]);
      await page.waitForSelector(movedStars, {hidden:true});
      assert.equal((await skyState()).total, 0);
      assert.equal(await page.$eval('.welcome-copy', el => el.getAnimations({subtree:true}).length), 0);
      console.log('PASS star interaction, controls, soundtrack, fullscreen and live motion preferences');
    }
    await page.click('.welcome-header .appearance-switch');
    await page.waitForSelector('html[data-theme=light]');
    await page.goto(new URL('/login', base).href);
    await page.waitForSelector('.auth-card');
    await checkHeader(page);
    assert.equal(await page.$(film), null);
    await page.close();
    console.log('PASS', width, 'px · layout, playback, pause, resume, login', reduced ? '· reduced motion' : '');
  }

  const saver = await browser.newPage();
  await saver.setViewport({width: 1280, height: 800});
  await saver.setCacheEnabled(false);
  await saver.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'connection', {value: {saveData: true}});
  });
  let filmRequests = 0;
  saver.on('request', req => { if (req.resourceType() === 'media') filmRequests++; });
  await saver.goto(base, {waitUntil: 'networkidle0'});
  assert.equal(filmRequests, 0, 'Data saving should load only the poster');
  await saver.click(play);
  await saver.waitForFunction(() => (document.querySelector('video')?.currentTime ?? 0) > 0.2);
  assert(filmRequests > 0);
  await saver.evaluate(() => {
    Object.defineProperty(document, 'fullscreenEnabled', {value: false});
  });
  await saver.click('button[aria-label="全屏观看"]');
  await saver.waitForSelector('button[aria-label="退出全屏"]');
  await saver.keyboard.press('Escape');
  await saver.waitForSelector('button[aria-label="全屏观看"]');
  await saver.close();
  console.log('PASS data saver · MP4 fetched only after explicit play');

  const page = await browser.newPage();
  await page.setCacheEnabled(false);
  await page.setRequestInterception(true);
  page.on('request', req => {
    if (new URL(req.url()).pathname === '/cheesecool-universe-v4.mp4') void req.abort();
    else void req.continue();
  });
  await page.goto(base);
  await page.waitForSelector('img.welcome-film-video[src="/cheesecool-universe-v4.webp"]', {visible: true});
  assert.equal(await page.$('.product-demo,.welcome-film-tools'), null);
  assert.equal(await page.$(film), null);
  assert(await page.$(login));
  console.log('PASS video network failure · poster and login remain available');
} finally {
  await browser.close();
}
