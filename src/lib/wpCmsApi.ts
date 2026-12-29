import { CmsPage, CmsPost, MediaItem, Product } from '../types/ecommerce';

export interface WpAuthStatus {
  envConfigured: boolean;
  passwordClaimed: boolean;
  authenticated: boolean;
  username: string | null;
  method: 'password' | 'firebase' | null;
}

export interface WpAuthResponse {
  token: string;
  expiresAt: string;
  username: string;
  method: 'password';
}

export interface CmsPublicData {
  products: Product[];
  deletedProductIds: string[];
  posts: CmsPost[];
  pages: CmsPage[];
}

export interface WpAdminState {
  products: Product[];
  deletedProductIds: string[];
  posts: CmsPost[];
  pages: CmsPage[];
  media: MediaItem[];
}

function buildAuthHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function fetchPublicCmsData(): Promise<CmsPublicData> {
  const res = await fetch('/api/cms/public');
  return parseJsonResponse<CmsPublicData>(res);
}

export async function fetchWpAuthStatus(token?: string | null): Promise<WpAuthStatus> {
  const res = await fetch('/api/wp/auth/status', {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return parseJsonResponse<WpAuthStatus>(res);
}

export async function setupWpAdminPassword(
  username: string,
  password: string,
): Promise<WpAuthResponse> {
  const res = await fetch('/api/wp/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJsonResponse<WpAuthResponse>(res);
}

export async function loginWpAdmin(username: string, password: string): Promise<WpAuthResponse> {
  const res = await fetch('/api/wp/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJsonResponse<WpAuthResponse>(res);
}

export async function changeWpAdminPassword(
  token: string | null,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; message: string }> {
  const res = await fetch('/api/wp/auth/change-password', {
    method: 'POST',
    headers: buildAuthHeaders(token),
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  return parseJsonResponse<{ ok: boolean; message: string }>(res);
}

export async function logoutWpAdmin(token: string | null): Promise<void> {
  if (!token) return;
  await fetch('/api/wp/auth/logout', {
    method: 'POST',
    headers: buildAuthHeaders(token),
  }).catch(() => {});
}

export async function fetchWpAdminState(token: string | null): Promise<WpAdminState> {
  const res = await fetch('/api/wp/state', {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return parseJsonResponse<WpAdminState>(res);
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadWpMediaFile(token: string | null, file: File): Promise<MediaItem> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Only JPEG, PNG, or WebP images are allowed.');
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image must be smaller than 3 MB.');
  }
  const dataUrl = await readFileAsDataUrl(file);
  const res = await fetch('/api/wp/media/upload', {
    method: 'POST',
    headers: buildAuthHeaders(token),
    body: JSON.stringify({
      name: file.name,
      dataUrl,
    }),
  });
  const data = await parseJsonResponse<{ media: MediaItem }>(res);
  return data.media;
}

export async function deleteWpMedia(token: string | null, mediaId: string): Promise<void> {
  const res = await fetch(`/api/wp/media/${encodeURIComponent(mediaId)}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function saveWpProduct(
  token: string | null,
  product: Partial<Product> & { name: string; price: number; discountPrice: number },
): Promise<Product> {
  const res = await fetch('/api/wp/products', {
    method: 'POST',
    headers: buildAuthHeaders(token),
    body: JSON.stringify(product),
  });
  const data = await parseJsonResponse<{ product: Product }>(res);
  return data.product;
}

export async function deleteWpProduct(token: string | null, productId: string): Promise<void> {
  const res = await fetch(`/api/wp/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function saveWpPost(
  token: string | null,
  post: Partial<CmsPost> & { title: string; content: string },
): Promise<CmsPost> {
  const res = await fetch('/api/wp/posts', {
    method: 'POST',
    headers: buildAuthHeaders(token),
    body: JSON.stringify(post),
  });
  const data = await parseJsonResponse<{ post: CmsPost }>(res);
  return data.post;
}

export async function deleteWpPost(token: string | null, postId: string): Promise<void> {
  const res = await fetch(`/api/wp/posts/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function saveWpPage(
  token: string | null,
  page: Partial<CmsPage> & { title: string; content: string },
): Promise<CmsPage> {
  const res = await fetch('/api/wp/pages', {
    method: 'POST',
    headers: buildAuthHeaders(token),
    body: JSON.stringify(page),
  });
  const data = await parseJsonResponse<{ page: CmsPage }>(res);
  return data.page;
}

export async function deleteWpPage(token: string | null, pageId: string): Promise<void> {
  const res = await fetch(`/api/wp/pages/${encodeURIComponent(pageId)}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}
