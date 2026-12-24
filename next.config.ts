import type { NextConfig } from 'next';

const config: NextConfig = {
  async headers(){return[
    {source:'/voice-local-v2/:path*',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]},
    {source:'/cheesecool-universe-v4.:ext(mp4|webp)',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]},
    {source:'/offline-sw.js',headers:[{key:'Cache-Control',value:'no-cache'},{key:'Service-Worker-Allowed',value:'/'}]},{source:'/offline-shell.html',headers:[{key:'Cache-Control',value:'no-cache'}]},{source:'/offline-assets/:path*',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]}];},
  serverExternalPackages: ['jsdom', 'ffmpeg-static', '@napi-rs/canvas', '@sparticuz/chromium', 'puppeteer-core'],
  outputFileTracingIncludes: {'/*': ['./node_modules/ffmpeg-static/ffmpeg','./public/service-probe/*','./node_modules/@sparticuz/chromium/bin/*']},
};

export default config;
