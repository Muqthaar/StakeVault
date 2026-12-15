const FALLBACK_PATH = "/home";
const BASE_URL = "https://stakevault.invalid";

export function safeRedirect(value: string | null | undefined): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\")
  ) {
    return FALLBACK_PATH;
  }

  try {
    const destination = new URL(value, BASE_URL);
    return destination.origin === BASE_URL ? value : FALLBACK_PATH;
  } catch {
    return FALLBACK_PATH;
  }
}