import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { OnModuleDestroy } from "@nestjs/common";
import { betterAuth } from "better-auth";
import { googleClaims } from "./google.js";
import { Pool } from "pg";
import type { AuthConfig, Letter } from "./config.js";

export const basePath = "/api/v1/auth";

export class Identity implements OnModuleDestroy {
  readonly pool: Pool;
  readonly auth;
  readonly secure: boolean;
  readonly cookie: string;
  readonly csrfCookie: string;
  constructor(readonly config: AuthConfig) {
    this.secure = config.origin.startsWith("https:");
    this.cookie = this.secure ? "__Host-risetku" : "risetku.local";
    this.csrfCookie = this.secure
      ? "__Host-risetku.csrf"
      : "risetku.local.csrf";
    this.pool = new Pool({
      ...config.database,
      max: 5,
      options: "-c search_path=authn",
      connectionTimeoutMillis: 2500,
      statement_timeout: 5000,
    });
    this.pool.on("error", () => console.warn("Koneksi identitas terputus."));
    const mail = (purpose: Letter["purpose"], to: string, token: string) =>
      config.deliver({
        purpose,
        to,
        link:
          config.origin +
          (purpose === "verify" ? "/verifikasi" : "/reset-password") +
          "#token=" +
          encodeURIComponent(token),
      });
    this.auth = betterAuth({
      appName: "Risetku",
      baseURL: config.origin,
      basePath,
      secret: config.secret,
      trustedOrigins: [config.origin],
      database: this.pool,
      logger: { disabled: true },
      telemetry: { enabled: false },
      // Atomic PostgreSQL limits in the controller cover all exposed actions.
      rateLimit: { enabled: false },
      advanced: {
        database: { generateId: "uuid" },
        cookiePrefix: "risetku",
        useSecureCookies: false,
        defaultCookieAttributes: {
          secure: this.secure,
          httpOnly: true,
          sameSite: "lax",
          path: "/",
        },
        cookies: { session_token: { name: this.cookie } },
      },
      session: {
        expiresIn: 7 * 86400,
        disableSessionRefresh: true,
        cookieCache: { enabled: false },
      },
      verification: { storeIdentifier: "hashed" },
      account: {
        encryptOAuthTokens: true,
        updateAccountOnSignIn: false,
        accountLinking: { enabled: false, disableImplicitLinking: true },
      },
      // Google is used only for identity. Never retain permission to call its APIs.
      databaseHooks: {
        account: {
          create: {
            before: async () => ({
              data: {
                accessToken: null,
                refreshToken: null,
                idToken: null,
              },
            }),
          },
        },
      },
      plugins: config.google ? [googleClaims(config.google.clientId)] : [],
      socialProviders: config.google
        ? {
            google: {
              ...config.google,
              prompt: "select_account",
              includeGrantedScopes: false,
            },
          }
        : {},
      emailAndPassword: {
        enabled: true,
        minPasswordLength: 12,
        maxPasswordLength: 128,
        requireEmailVerification: true,
        autoSignIn: false,
        revokeSessionsOnPasswordReset: true,
        resetPasswordTokenExpiresIn: 900,
        sendResetPassword: ({ user, token }) =>
          mail("reset", user.email, token),
      },
      emailVerification: {
        sendOnSignUp: true,
        sendOnSignIn: false,
        autoSignInAfterVerification: false,
        expiresIn: 3600,
        sendVerificationEmail: ({ user, token }) =>
          mail("verify", user.email, token),
      },
    });
  }

  async ready() {
    const { rows } = await this.pool.query<{ ready: boolean }>(`
      SELECT NOT rolsuper AND NOT rolbypassrls
        AND NOT has_schema_privilege(current_user,'riset','USAGE')
        AND has_table_privilege(current_user,'authn.session','SELECT')
        AND has_table_privilege(current_user,'authn.event','INSERT')
        AND NOT has_table_privilege(current_user,'authn.event','DELETE') AS ready
      FROM pg_roles WHERE rolname=current_user`);
    return rows[0]?.ready === true;
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  digest(value: string) {
    return createHmac("sha256", this.config.secret)
      .update(value)
      .digest("base64url");
  }

  cookieHeader(name: string, value: string, age: number) {
    return (
      name +
      "=" +
      value +
      "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
      age +
      (this.secure ? "; Secure" : "")
    );
  }

  bootstrap(cookie?: string) {
    const stored = cookie
      ?.split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(this.csrfCookie + "="))
      ?.slice(this.csrfCookie.length + 1);
    const seed =
      stored && /^[a-zA-Z0-9_-]{43}$/.test(stored)
        ? stored
        : randomBytes(32).toString("base64url");
    return {
      cookie: this.cookieHeader(this.csrfCookie, seed, 3600),
      token: this.digest("guest:" + seed),
    };
  }

  validCsrf(actual: unknown, expected: string) {
    if (typeof actual !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(actual))
      return false;
    return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
  }

  async session(cookie: string) {
    const result = await this.auth.api.getSession({
      headers: new Headers({ cookie }),
    });
    if (!result?.user.emailVerified) return null;
    return {
      accountId: result.user.id,
      name: result.user.name,
      email: result.user.email,
      expiresAt: result.session.expiresAt.toISOString(),
      csrfToken: this.digest("session:" + result.session.id),
      sessionId: result.session.id,
    };
  }

  async take(bucket: string, maximum: number) {
    const { rows } = await this.pool.query<{ hits: number }>(
      `
      INSERT INTO authn.attempt AS a(digest,hits,expires_at)
      VALUES($1,1,now()+interval '10 minutes')
      ON CONFLICT(digest) DO UPDATE SET
       hits = CASE WHEN a.expires_at<=now() THEN 1 ELSE least(a.hits+1,10000) END,
       expires_at = CASE WHEN a.expires_at<=now() THEN excluded.expires_at ELSE a.expires_at END
      RETURNING hits`,
      [this.digest("rate:" + bucket)],
    );
    return rows[0]!.hits <= maximum;
  }

  async record(
    action: string,
    outcome: "ok" | "denied" | "limited" | "error",
    subject?: string,
  ) {
    await this.pool.query(
      "INSERT INTO authn.event(action,outcome,subject_hash) VALUES($1,$2,$3)",
      [action, outcome, subject ? this.digest("audit:" + subject) : null],
    );
  }
}
