export interface Item {
  id: string;
  name: string;
  createdAt: string;
}

export interface CreateItemRequest {
  name: string;
}

export interface ApiResponse<T = unknown> {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  _phantom?: T;
}

export interface SnsPublishRequest {
  message: string;
  subject?: string;
}

export interface StructuredLog {
  level: 'INFO' | 'WARN' | 'ERROR';
  message: string;
  [key: string]: unknown;
}

export type Nullable<T> = T | null;
