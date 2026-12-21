export interface ApiValidationDetail {
  path: string;
  message: string;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: ApiValidationDetail[];

  constructor(status: number, message: string, details?: ApiValidationDetail[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = (await response.json().catch(() => null)) as {
    error?: string;
    details?: ApiValidationDetail[];
  } | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error || 'Сталася помилка під час запиту до сервера',
      data?.details,
    );
  }

  return data as T;
}
