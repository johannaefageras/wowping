// Builds Ping as a static site in dist/ for Netlify.
//
// The app talks straight to Supabase, so the only server work is handing out the
// Supabase address, the routes and the security headers. All three become files
// here. server.py still works as before for local use or Render.
//
// Not included: link previews and Blizzard mounts, which need a server. The app
// already handles their absence (plain links, Ping's own creatures).
//
//   node scripts/build_netlify.mjs     reads .env, or Netlify's variables

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, 'dist');
const env = join(root, '.env');
if (existsSync(env)) process.loadEnvFile(env); // never overrides variables already set

const url = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const key = (process.env.SUPABASE_ANON_KEY ?? '').trim();
if (!/^https:\/\/[^\s/]+$/.test(url) || !key) {
	console.error('Saknar SUPABASE_URL eller SUPABASE_ANON_KEY. Lägg dem i .env eller i Netlifys miljövariabler.');
	process.exit(1);
}
// /config is public. A service key there would give everyone full access.
const role = key.startsWith('eyJ')
	? JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role
	: key.split('_')[1];
if (role === 'service_role' || role === 'secret') {
	console.error('SUPABASE_ANON_KEY är en hemlig nyckel. Använd den publika (anon eller publishable).');
	process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
cpSync(join(root, 'static'), out, {
	recursive: true,
	filter: (src) => basename(src) !== '.DS_Store',
});
const html = readFileSync(join(root, 'legacy', 'index.html'), 'utf8');
writeFileSync(join(out, 'index.html'), html);
for (const page of ['privacy', 'terms']) {
	cpSync(join(root, 'static', 'pages', `${page}.html`), join(out, `${page}.html`));
}
writeFileSync(join(out, 'config.json'), JSON.stringify({ supabaseUrl: url, supabaseAnonKey: key }));

writeFileSync(join(out, '_redirects'), '/config  /config.json  200\n/app  /index.html  200\n');

// Same policy as server.py, but the inline scripts' hashes are worked out here.
const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
	.map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`)
	.join(' ');
const csp = [
	"default-src 'self'",
	`script-src 'self' https://cdn.jsdelivr.net ${hashes}`,
	"style-src 'self' 'unsafe-inline'",
	"font-src 'self'",
	"img-src 'self' data: blob: https://res.cloudinary.com/eijd191d/",
	"media-src 'self' blob:",
	`connect-src 'self' ${url} ${url.replace(/^https/, 'wss')}`,
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'",
].join('; ');
writeFileSync(
	join(out, '_headers'),
	`/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: geolocation=(), microphone=(self), camera=(self)
  Strict-Transport-Security: max-age=31536000
`,
);
console.log(`Klart: dist/ pekar på ${url}`);
