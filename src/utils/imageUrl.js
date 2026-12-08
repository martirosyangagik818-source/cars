/**
 * Resolves an image path to work across both local development
 * and production deployments (such as GitHub Pages with a base path).
 */
export const BASE_URL = import.meta.env.BASE_URL;

export const DEFAULT_CAR_IMAGE = `${BASE_URL}images/hero-car.jpg`;

export function resolveImageUrl(url) {
  if (!url) {
    return DEFAULT_CAR_IMAGE;
  }

  // Handle external URLs, data URLs, and blob URLs
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:')
  ) {
    return url;
  }

  // If already prefixed with BASE_URL, avoid double prefixing
  if (BASE_URL !== '/' && url.startsWith(BASE_URL)) {
    return url;
  }

  // Remove leading slashes to safely join with BASE_URL (which ends with '/')
  const cleanPath = url.replace(/^\/+/, '');
  return `${BASE_URL}${cleanPath}`;
}

