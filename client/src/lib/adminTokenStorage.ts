const TOKEN_KEY_PREFIX = 'santa_admin_token_';

export function saveAdminToken(roomId: string, token: string): void {
  try {
    localStorage.setItem(`${TOKEN_KEY_PREFIX}${roomId}`, token);
  } catch {
    // Ігноруємо
  }
}

export function getAdminToken(roomId: string): string | null {
  try {
    return localStorage.getItem(`${TOKEN_KEY_PREFIX}${roomId}`);
  } catch {
    return null;
  }
}
