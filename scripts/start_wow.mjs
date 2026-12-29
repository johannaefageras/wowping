// Runs the WoW version of Ping locally:   npm run wow
//
// Builds dist/ with build_netlify.mjs and serves it the way Netlify does (same
// routes and headers). Every page load rebuilds, so a reload shows your edits.
// (`npm run dev` starts the unfinished SvelteKit version instead.)

import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const port = Number(process.env.PORT) || 8000;
const build = () =>
	execFileSync(process.execPath, [join(root, 'scripts', 'build_netlify.mjs')], { stdio: ['ignore', 'ignore', 'inherit'] });

const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json',
	'.webmanifest': 'application/manifest+json',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.ico': 'image/x-icon',
	'.woff2': 'font/woff2',
	'.wav': 'audio/wav',
	'.xml': 'application/xml',
	'.txt': 'text/plain; charset=utf-8',
};
const ROUTES = { '/': '/index.html', '/app': '/index.html', '/config': '/config.json', '/privacy': '/privacy.html', '/terms': '/terms.html' };

try {
	build();
} catch {
	process.exit(1); // the build has already said why
}

createServer((req, res) => {
	try {
		const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
		if (path === '/' || path === '/app') build();
		const file = normalize(join(dist, ROUTES[path] ?? path));
		if (!file.startsWith(dist + sep) || !statSync(file).isFile()) throw new Error('not found');
		for (const line of readFileSync(join(dist, '_headers'), 'utf8').split('\n').slice(1)) {
			const at = line.indexOf(':');
			if (at > 0 && !line.includes('Strict-Transport')) res.setHeader(line.slice(0, at).trim(), line.slice(at + 1).trim());
		}
		const body = readFileSync(file);
		res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
		res.end(body);
	} catch (e) {
		// status is set when the build itself failed; the reason is in the terminal.
		const failed = e.status !== undefined;
		res.writeHead(failed ? 500 : 404, { 'Content-Type': 'text/plain; charset=utf-8' });
		res.end(failed ? 'Bygget misslyckades. Se terminalen.' : '404');
	}
})
	.on('error', (e) => {
		console.error(e.code === 'EADDRINUSE' ? `Port ${port} är upptagen. Prova: PORT=8010 npm run wow` : e.message);
		process.exit(1);
	})
	.listen(port, 'localhost', () => console.log(`\n  Ping i Azeroth:  http://localhost:${port}/app?tema=wow\n\n  Avsluta med Ctrl+C\n`));
