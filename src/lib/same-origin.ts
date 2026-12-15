export function isSameOriginRequest(request: Request, originHeader: string | null): boolean {
  if (!originHeader) return false;

  try {
    const origin = new URL(originHeader);
    const requestUrl = new URL(request.url);
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost || request.headers.get("host") || requestUrl.host;
    const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const protocol = (forwardedProtocol || requestUrl.protocol).replace(/:$/, "");

    return origin.origin === new URL(`${protocol}://${host}`).origin;
  } catch {
    return false;
  }
}
