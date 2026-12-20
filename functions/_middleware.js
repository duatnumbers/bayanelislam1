const BLOCKED = new Set([
  '/readme.md',
  '/.gitignore',
  '/.gitattributes',
  '/_redirects',
  '/_headers',
  '/_middleware.js',
  '/package.json',
  '/package-lock.json',
  '/wrangler.toml'
]);
const BLOCKED_PREFIXES = ['/functions/', '/tools/', '/lib/', '/.git/', '/.github/'];

export async function onRequest(context) {
  const path = new URL(context.request.url).pathname.toLowerCase();
  let block = BLOCKED.has(path);
  if (!block) {
    for (const prefix of BLOCKED_PREFIXES) {
      if (path.startsWith(prefix)) { block = true; break; }
    }
  }
  if (block) {
    return new Response('404 Not Found', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' }
    });
  }
  return context.next();
}
