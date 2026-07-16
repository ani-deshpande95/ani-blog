export interface Category {
  id: number;
  name: string;
  slug: string;
  post_count?: number;
}

export interface Author {
  id: string;
  name: string;
}

export interface Post {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  tags: string[];
  published: boolean;
  createdAt: string;
  updatedAt: string;
  category: Pick<Category, 'id' | 'name' | 'slug'> | null;
  author: Author | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PostListResponse {
  data: Post[];
  pagination: Pagination;
}

export interface Tag {
  id: number;
  name: string;
  count: number;
}

export interface Comment {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'author' | 'admin';
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}
