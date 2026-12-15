export function getPublicImageSource(value: string | null | undefined): string | null {
  if (!value) return null;
  const source = value.trim();
  if (/^\/api\/files\/[A-Za-z0-9_-]+$/.test(source)) return source;
  if (
    source === "/project-images/smartroute.svg" ||
    source === "/project-images/farmsense.svg" ||
    source === "/project-images/solarpulse-monitor.svg" ||
    source === "/project-images/carelink-campus.svg" ||
    source === "/project-images/skillspring-labs.svg"
  ) return source;
  try {
    const url = new URL(source);
    return url.protocol === "https:" && url.hostname === "images.unsplash.com" ? url.href : null;
  } catch {
    return null;
  }
}
