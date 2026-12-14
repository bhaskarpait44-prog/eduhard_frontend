import { getFileUrl } from '@/utils/helpers';
import useAuthStore from '@/store/authStore';

/**
 * Resolves a local upload path or remote URL into a @react-pdf/renderer <Image> source,
 * attaching the Bearer token when fetching protected local files.
 */
export function resolvePdfMediaSource(path) {
  if (!path) return null;
  const uri = getFileUrl(path);
  if (!uri) return null;
  if (/^(blob:|data:)/i.test(uri)) return uri;

  const token = useAuthStore.getState().token;
  return token
    ? { uri, method: 'GET', headers: { Authorization: `Bearer ${token}` } }
    : uri;
}
