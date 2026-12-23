import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { supabaseConfig } from './lib/supabase-config';

export async function proxy(request: NextRequest) {
  const config=supabaseConfig();
  let response = NextResponse.next({ request });
  if (!config) return response;
  const client = createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values) => {
        for (const { name, value } of values) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of values) response.cookies.set(name, value, options);
        response.headers.set('Cache-Control','private, no-store');
        response.headers.set('Pragma','no-cache');
        response.headers.set('Expires','0');
      },
    },
  });
  await client.auth.getClaims();
  return response;
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon\\.ico$|favicon\\.svg$|cheesecool-(?:logo\\.svg|social\\.png|night-sky\\.webp|universe-v4\\.(?:mp4|webp)|192\\.png|512\\.png|app-icon\\.svg|capture-extension\\.zip)$|lightvid-mark\\.svg$|workspace-graph\\.js$|offline-sw\\.js$|offline-shell\\.html$|offline-assets/|voice-local-v1/|service-probe/).*)'] };
