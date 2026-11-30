import type { NextConfig } from 'next';

const config: NextConfig = {
  serverExternalPackages: ['jsdom', 'ffmpeg-static', '@napi-rs/canvas', '@sparticuz/chromium', 'puppeteer-core'],
  outputFileTracingIncludes: {'/*': ['./node_modules/ffmpeg-static/ffmpeg','./public/service-probe/*','./node_modules/@sparticuz/chromium/bin/*']},
};

export default config;
