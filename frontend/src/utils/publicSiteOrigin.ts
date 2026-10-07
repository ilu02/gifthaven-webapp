/** Preview links should remain on the deployment being reviewed. */
export function resolvePublicSiteOrigin(configured: string, current: string): string {
  try {
    if (new URL(current).hostname.endsWith('.vercel.app') &&
        configured && new URL(configured).hostname.endsWith('.vercel.app')) return current;
  } catch { /* validated configuration and the browser origin are used below */ }
  return configured || current;
}
