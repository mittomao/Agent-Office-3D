import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";

export interface PublicUser {
  id: string;
  email: string;
  name: string;
}

interface StoredUser extends PublicUser {
  passwordHash: string;
  salt: string;
}

interface TokenPayload {
  sub: string;
  email: string;
  name: string;
  exp: number;
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString("hex");
}

export class AuthService {
  private readonly secret: string;
  private readonly usersByEmail = new Map<string, StoredUser>();

  constructor(secret: string, seedDemoUser = true) {
    this.secret = secret;
    if (seedDemoUser) {
      this.register("demo@agentoffice.vn", "123456", "Demo User");
    }
  }

  register(email: string, password: string, name: string): { user: PublicUser; token: string } {
    const normalized = email.trim().toLowerCase();
    if (this.usersByEmail.has(normalized)) {
      throw new Error("Email đã được đăng ký");
    }

    const salt = randomBytes(16).toString("hex");
    const stored: StoredUser = {
      id: `user-${randomUUID().slice(0, 8)}`,
      email: normalized,
      name: name.trim(),
      salt,
      passwordHash: hashPassword(password, salt),
    };
    this.usersByEmail.set(normalized, stored);

    const user: PublicUser = { id: stored.id, email: stored.email, name: stored.name };
    return { user, token: this.signToken(user) };
  }

  login(email: string, password: string): { user: PublicUser; token: string } {
    const normalized = email.trim().toLowerCase();
    const stored = this.usersByEmail.get(normalized);
    if (!stored) {
      throw new Error("Email hoặc mật khẩu không đúng");
    }

    const candidateHash = Buffer.from(hashPassword(password, stored.salt), "hex");
    const expectedHash = Buffer.from(stored.passwordHash, "hex");
    if (
      candidateHash.length !== expectedHash.length ||
      !timingSafeEqual(candidateHash, expectedHash)
    ) {
      throw new Error("Email hoặc mật khẩu không đúng");
    }

    const user: PublicUser = { id: stored.id, email: stored.email, name: stored.name };
    return { user, token: this.signToken(user) };
  }

  verifyToken(token: string): PublicUser | null {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, signature] = parts;
    if (!encoded || !signature) return null;

    const expectedSig = createHmac("sha256", this.secret).update(encoded).digest("base64url");
    if (signature.length !== expectedSig.length) return null;
    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
      return null;
    }

    try {
      const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as TokenPayload;
      if (Date.now() > payload.exp) return null;
      return { id: payload.sub, email: payload.email, name: payload.name };
    } catch {
      return null;
    }
  }

  private signToken(user: PublicUser): string {
    const payload: TokenPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = createHmac("sha256", this.secret).update(encoded).digest("base64url");
    return `${encoded}.${signature}`;
  }
}
