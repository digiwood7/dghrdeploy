import bcrypt from "bcryptjs";

const SALT_ROUNDS = 8;

/**
 * 비밀번호를 bcrypt로 해싱
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * 비밀번호 검증 (해시 비교)
 */
export async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

/**
 * 비밀번호가 해시인지 평문인지 확인
 * bcrypt 해시는 '$2a$' 또는 '$2b$'로 시작
 */
export function isHashedPassword(password: string): boolean {
  return password.startsWith("$2a$") || password.startsWith("$2b$");
}
