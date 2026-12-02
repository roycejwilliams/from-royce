export function hostOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// Free hosting subdomains (e.g. giant-apps-109805.framer.app) are placeholders,
// not addresses worth showing or linking to. The site is still embedded so
// visitors can use it; only the visible address and outbound links are hidden.
const PLACEHOLDER_HOSTS = [
  "framer.app",
  "framer.website",
  "framer.ai",
  "vercel.app",
  "netlify.app",
  "webflow.io",
  "github.io",
  "pages.dev",
  "onrender.com",
  "up.railway.app",
  "herokuapp.com",
];

export function hasRealAddress(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return !PLACEHOLDER_HOSTS.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`),
    );
  } catch {
    return false;
  }
}
