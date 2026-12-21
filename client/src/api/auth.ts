import { ApiError, requestJson } from './client';

export interface AuthUser {
  id: string;
  email: string;
}

export interface AutoLoginResponse {
  user: AuthUser;
  roomId: string;
}

export function requestOtpCode(email: string): Promise<{ message: string }> {
  return requestJson<{ message: string }>('/api/auth/request-code', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function verifyOtpCode(email: string, code: string): Promise<{ user: AuthUser }> {
  return requestJson<{ user: AuthUser }>('/api/auth/verify-code', {
    method: 'POST',
    body: JSON.stringify({ email, code }),
  });
}

export async function getMe(): Promise<AuthUser | null> {
  try {
    const data = await requestJson<{ user: AuthUser }>('/api/auth/me');
    return data.user;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return null;
    }
    throw err;
  }
}

export function logout(): Promise<void> {
  return requestJson<void>('/api/auth/logout', {
    method: 'POST',
  });
}

export function consumeInviteToken(inviteToken: string): Promise<AutoLoginResponse> {
  return requestJson<AutoLoginResponse>(`/api/auth/invite/${encodeURIComponent(inviteToken)}`, {
    method: 'POST',
  });
}

export function consumePersonalToken(personalToken: string): Promise<AutoLoginResponse> {
  return requestJson<AutoLoginResponse>(
    `/api/auth/assignment/${encodeURIComponent(personalToken)}`,
    { method: 'POST' },
  );
}
