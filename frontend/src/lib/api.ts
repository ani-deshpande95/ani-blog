import type {
  AuthResponse,
  Category,
  Comment,
  Post,
  PostListResponse,
  Tag,
} from './types';

const API_BASE = import.meta.env.VITE_API_URL || '';

const TOKEN_KEY = 'ani_blog_token';

export function getToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}
export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = false } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface PostQuery {
  search?: string;
  category?: string;
  tag?: string;
  page?: number;
  limit?: number;
}

export const api = {
  // Posts
  listPosts(q: PostQuery = {}): Promise<PostListResponse> {
    const params = new URLSearchParams();
    if (q.search) params.set('search', q.search);
    if (q.category) params.set('category', q.category);
    if (q.tag) params.set('tag', q.tag);
    if (q.page) params.set('page', String(q.page));
    if (q.limit) params.set('limit', String(q.limit));
    const qs = params.toString();
    return request<PostListResponse>(`/posts${qs ? `?${qs}` : ''}`);
  },
  getPost(slug: string): Promise<Post> {
    return request<Post>(`/posts/${slug}`);
  },
  listTags(): Promise<string[]> {
    return request<string[]>('/posts/tags/all');
  },

  // Categories
  listCategories(): Promise<Category[]> {
    return request<Category[]>('/categories');
  },
  createCategory(name: string): Promise<Category> {
    return request<Category>('/categories', { method: 'POST', body: { name }, auth: true });
  },
  updateCategory(id: number, name: string): Promise<Category> {
    return request<Category>(`/categories/${id}`, { method: 'PUT', body: { name }, auth: true });
  },
  deleteCategory(id: number): Promise<void> {
    return request<void>(`/categories/${id}`, { method: 'DELETE', auth: true });
  },

  // Comments
  listComments(slug: string): Promise<Comment[]> {
    return request<Comment[]>(`/posts/${slug}/comments`);
  },
  createComment(
    slug: string,
    payload: { authorName: string; authorEmail?: string; body: string }
  ): Promise<Comment> {
    return request<Comment>(`/posts/${slug}/comments`, { method: 'POST', body: payload });
  },

  // Auth
  login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } });
  },

  // Tags
  listAllTags(): Promise<Tag[]> {
    return request<Tag[]>('/tags');
  },
  createTag(name: string): Promise<Tag> {
    return request<Tag>('/tags', { method: 'POST', body: { name }, auth: true });
  },
  renameTag(id: number, name: string): Promise<Tag> {
    return request<Tag>(`/tags/${id}`, { method: 'PUT', body: { name }, auth: true });
  },
  deleteTag(id: number): Promise<void> {
    return request<void>(`/tags/${id}`, { method: 'DELETE', auth: true });
  },

  // Admin writes
  createPost(payload: Partial<Post> & { title: string; content: string }): Promise<Post> {
    return request<Post>('/posts', { method: 'POST', body: payload, auth: true });
  },
  updatePost(id: string, payload: Partial<Post>): Promise<Post> {
    return request<Post>(`/posts/${id}`, { method: 'PUT', body: payload, auth: true });
  },
  deletePost(id: string): Promise<void> {
    return request<void>(`/posts/${id}`, { method: 'DELETE', auth: true });
  },
};
