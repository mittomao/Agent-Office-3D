import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client.js";
import { usersTable } from "../db/schema.js";

export const DEMO_USER_ID = "user-demo";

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
  private readonly db?: AppDatabase;
  private readonly seedDemoUser: boolean;
  private readonly usersByEmail = new Map<string, StoredUser>();

  constructor(secret: string, seedDemoUser = true, db?: AppDatabase) {
    this.secret = secret;
    this.seedDemoUser = seedDemoUser;
    this.db = db;
    if (seedDemoUser) {
      const salt = "demo-static-salt-agent-office";
      this.usersByEmail.set("demo@agentoffice.vn", {
        id: DEMO_USER_ID,
        email: "demo@agentoffice.vn",
        name: "Demo User",
        salt,
        passwordHash: hashPassword("123456", salt),
      });
    }
  }

  async init(): Promise<void> {
    if (!this.db || !this.seedDemoUser) return;
    const demo = this.usersByEmail.get("demo@agentoffice.vn");
    if (!demo) return;
    await this.db
      .insert(usersTable)
      .values({
        id: demo.id,
        email: demo.email,
        name: demo.name,
        salt: demo.salt,
        passwordHash: demo.passwordHash,
      })
      .onConflictDoNothing();
  }

  async register(
    email: string,
    password: string,
    name: string,
  ): Promise<{ user: PublicUser; token: string }> {
    const normalized = email.trim().toLowerCase();
    if (this.db) {
      const existing = await this.db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, normalized))
        .limit(1);
      if (existing.length > 0) {
        throw new Error("Email đã được đăng ký");
      }
    } else if (this.usersByEmail.has(normalized)) {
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

    if (this.db) {
      await this.db.insert(usersTable).values({
        id: stored.id,
        email: stored.email,
        name: stored.name,
        salt: stored.salt,
        passwordHash: stored.passwordHash,
      });
    }
    this.usersByEmail.set(normalized, stored);

    const user: PublicUser = { id: stored.id, email: stored.email, name: stored.name };
    return { user, token: this.signToken(user) };
  }

  async login(email: string, password: string): Promise<{ user: PublicUser; token: string }> {
    const normalized = email.trim().toLowerCase();
    let stored = this.usersByEmail.get(normalized);
    if (!stored && this.db) {
      const [row] = await this.db
        .select()
        .from(usersTable)
        .where(eq(usersTable.email, normalized))
        .limit(1);
      if (row) {
        stored = {
          id: row.id,
          email: row.email,
          name: row.name,
          salt: row.salt,
          passwordHash: row.passwordHash,
        };
        this.usersByEmail.set(normalized, stored);
      }
    }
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
