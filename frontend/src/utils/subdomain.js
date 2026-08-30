const RESERVED_SUBDOMAINS = new Set(['www', 'app', 'platform', 'admin', 'api']);
const IP_PATTERN = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;

// Hosting platforms whose *.domain subdomains are assigned to different
// projects/deployments, not to our own tenants — e.g. my-app.vercel.app is
// one project's preview URL, not a school subdomain of "vercel.app".
const PLATFORM_DOMAINS = new Set(['vercel.app', 'netlify.app', 'pages.dev', 'github.io']);

// Resolves a school's slug from the hostname, e.g. lyceetest.edugestpro.cf
// -> "lyceetest". Returns null on the bare domain, an IP, a reserved
// subdomain (www/app/platform/admin/api), or a hosting-platform preview
// domain we don't control the subdomains of (vercel.app, etc).
// Supports lyceetest.localhost in dev — browsers resolve any *.localhost
// hostname to loopback automatically, no /etc/hosts edit needed.
export function getSubdomainSlug() {
  const hostname = window.location.hostname;

  if (hostname === 'localhost' || IP_PATTERN.test(hostname)) return null;

  const parts = hostname.split('.');
  const isLocalhostSubdomain = parts.length === 2 && parts[1] === 'localhost';
  const isProdSubdomain = parts.length > 2 && !PLATFORM_DOMAINS.has(parts.slice(-2).join('.'));

  if (!isLocalhostSubdomain && !isProdSubdomain) return null;

  const sub = parts[0];
  return RESERVED_SUBDOMAINS.has(sub) ? null : sub;
}

// Builds the branded subdomain URL for a school, e.g. on
// https://edugestpro.cf this returns https://lyceetest.edugestpro.cf ; in
// dev on localhost it returns http://lyceetest.localhost:5173 (works
// directly in the browser, no DNS setup needed). Returns null for an IP
// host, where subdomains can't resolve.
export function buildSchoolUrl(slug) {
  const { protocol, hostname, port } = window.location;
  if (IP_PATTERN.test(hostname)) return null;

  const parts = hostname.split('.');
  let base;
  if (hostname === 'localhost' || (parts.length === 2 && parts[1] === 'localhost')) {
    base = 'localhost';
  } else if (parts.length > 2) {
    base = parts.slice(-2).join('.');
  } else {
    base = hostname;
  }

  if (PLATFORM_DOMAINS.has(base)) return null;

  const portSuffix = port ? `:${port}` : '';
  return `${protocol}//${slug}.${base}${portSuffix}`;
}
