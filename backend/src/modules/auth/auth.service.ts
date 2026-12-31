import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { hash as argon2hash, verify as argon2verify } from 'argon2';
import type { User } from '@prisma/client';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import type { JwtPayload } from '../../common/decorators/current-user.decorator.js';
import { UsersService } from '../users/users.service.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import { ARGON2_OPTIONS, DUMMY_PASSWORD_HASH } from './password-hash.js';
import { RefreshTokenStore, type IssuedToken, type RefreshClaims } from './refresh-token.store.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /** Access token TTL in seconds (for clients to schedule a refresh). */
  expiresIn: number;
}

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    displayName: string | null;
    role: string;
  };
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

type SessionUser = Pick<User, 'id' | 'passwordHash' | 'sessionsEndedAt'>;

/**
 * A refresh token from before the RefreshToken table (no family) has no row to revoke, so one signed before the
 * sessions were last ended is refused by its date.
 */
function isEndedLegacyToken(claims: RefreshClaims, sessionsEndedAt: Date | null): boolean {
  if (claims.fam || !sessionsEndedAt) return false;
  return (claims.iat ?? 0) * 1000 <= sessionsEndedAt.getTime();
}

/** The password was changed or the sessions were ended after `before` was read: what it allowed is over. */
function isSessionOver(before: SessionUser, now: SessionUser): boolean {
  return before.passwordHash !== now.passwordHash || before.sessionsEndedAt?.getTime() !== now.sessionsEndedAt?.getTime();
}

function invalidCredentials(): UnauthorizedException {
  return new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
}

function invalidRefreshToken(): UnauthorizedException {
  return new UnauthorizedException({
    code: 'INVALID_REFRESH_TOKEN',
    message: 'Refresh token is invalid or expired.',
  });
}

/** Convert a vercel/ms string like '15m' or '30d' to seconds. */
function parseTtlToSeconds(ttl: string): number {
  const match = /^(\d+)([smhd])$/.exec(ttl);
  if (!match) return 900; // default 15 min
  const n = parseInt(match[1]!, 10);
  const unit = match[2]!;
  const map: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return n * (map[unit] ?? 1);
}

@Injectable()
export class AuthService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlSeconds: number;

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<EnvironmentVariables>,
    private readonly refreshTokens: RefreshTokenStore,
  ) {
    this.accessSecret =
      config.get<string>('JWT_ACCESS_SECRET') ??
      'thekra-access-secret-change-in-production';
    this.refreshSecret =
      config.get<string>('JWT_REFRESH_SECRET') ??
      'thekra-refresh-secret-change-in-production';
    const accessTtl = config.get<string>('ACCESS_TTL') ?? '15m';
    const refreshTtl = config.get<string>('REFRESH_TTL') ?? '30d';
    this.accessTtlSeconds = parseTtlToSeconds(accessTtl);
    this.refreshTtlSeconds = parseTtlToSeconds(refreshTtl);
  }

  // ── Public API ────────────────────────────────────────────────────────────

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const email = dto.email.toLowerCase().trim();

    // Hash even if email already exists — constant-time path to avoid timing oracle.
    const passwordHash = await argon2hash(dto.password, ARGON2_OPTIONS);

    if (await this.users.isEmailHeld(email)) {
      throw new ConflictException({
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'An account with this email already exists.',
      });
    }

    const user = await this.users.create({
      email,
      passwordHash,
      displayName: dto.displayName,
    });

    void this.users.touchLastLogin(user.id);
    const tokens = await this.startSession(user);
    return { user: this.safeUser(user), ...tokens };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const email = dto.email.toLowerCase().trim();
    const user = await this.users.findByEmail(email);

    // Always run argon2.verify to prevent timing oracle.
    const hashToVerify = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
    const valid = await argon2verify(hashToVerify, dto.password);

    if (!user || !valid) throw invalidCredentials();

    const tokens = await this.startSession(user);
    void this.users.touchLastLogin(user.id);
    return { user: this.safeUser(user), ...tokens };
  }

  /**
   * Rotating refresh (round 9, W1-4): the token used is revoked and the next one joins its family. A revoked token
   * seen again revokes the whole family (RefreshTokenStore.rotate).
   */
  async refresh(rawRefreshToken: string): Promise<TokenPair> {
    const payload = this.verifyRefreshToken(rawRefreshToken);
    // Confirm the user still exists (e.g. account deleted between refreshes).
    const user = payload ? await this.users.findById(payload.sub) : null;
    if (!payload || !user || isEndedLegacyToken(payload, user.sessionsEndedAt)) throw invalidRefreshToken();
    const issued = await this.refreshTokens.rotate(payload, this.refreshExpiry());
    const tokens = issued && (await this.signTokens(user, issued));
    if (!tokens) throw invalidRefreshToken();
    return tokens;
  }

  /** A new session for whoever proved, against `user` as read then, that the account is theirs. */
  async startSession(user: SessionUser): Promise<TokenPair> {
    const tokens = await this.signTokens(user, await this.refreshTokens.issue(user.id, this.refreshExpiry()));
    if (!tokens) throw invalidCredentials();
    return tokens;
  }

  /** Logout: revokes the session's refresh-token family, named by the access token or by the refresh token itself. */
  async logout(accessFamily: string | undefined, rawRefreshToken: string | undefined): Promise<void> {
    const families = new Set<string>();
    if (accessFamily) families.add(accessFamily);
    const claims = rawRefreshToken ? this.verifyRefreshToken(rawRefreshToken) : null;
    if (claims?.fam) families.add(claims.fam);
    // A token from before the table (a jti, no family): recorded as revoked, so it cannot refresh after logout.
    else if (claims?.jti) await this.refreshTokens.revokeLegacy({ ...claims, jti: claims.jti });
    for (const familyId of families) await this.refreshTokens.revokeFamily(familyId);
  }

  // ── Internal helpers ──────────────────────────────────────────────────────

  private verifyRefreshToken(raw: string): (JwtPayload & RefreshClaims) | null {
    try {
      return this.jwt.verify<JwtPayload & RefreshClaims>(raw, { secret: this.refreshSecret });
    } catch {
      return null;
    }
  }

  private refreshExpiry(): Date {
    return new Date(Date.now() + this.refreshTtlSeconds * 1000);
  }

  /**
   * Signs the pair of a token already recorded, after reading the account again: when the sessions were ended (or the
   * password changed) since `seen` was read, the session is revoked and the answer is null. Ending them later revokes
   * the row like any other. The tokens carry the account as it is now: a tokenVersion raised meanwhile by a copied
   * token of another session (RefreshTokenStore) does not end this one.
   */
  private async signTokens(seen: SessionUser, issued: IssuedToken): Promise<TokenPair | null> {
    const user = await this.users.findById(seen.id);
    if (!user || isSessionOver(seen, user)) {
      await this.refreshTokens.revokeFamily(issued.familyId);
      return null;
    }
    const jwtPayload: JwtPayload = { sub: user.id, email: user.email, role: user.role };
    // expiresIn must be a number (seconds) for @nestjs/jwt v12 strict types
    const accessToken = this.jwt.sign(
      { ...jwtPayload, ver: user.tokenVersion, fam: issued.familyId },
      { secret: this.accessSecret, expiresIn: this.accessTtlSeconds },
    );
    const refreshToken = this.jwt.sign(
      { ...jwtPayload, jti: issued.jti, fam: issued.familyId },
      { secret: this.refreshSecret, expiresIn: this.refreshTtlSeconds },
    );
    return { accessToken, refreshToken, expiresIn: this.accessTtlSeconds };
  }

  private safeUser(user: {
    id: string;
    email: string;
    displayName: string | null;
    role: string;
  }) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    };
  }

  /** Exposed for tests — hash a password without the full register flow. */
  hashPassword(password: string): Promise<string> {
    return argon2hash(password, ARGON2_OPTIONS);
  }

  /** Exposed for tests. */
  verifyPassword(hash: string, password: string): Promise<boolean> {
    return argon2verify(hash, password);
  }
}
