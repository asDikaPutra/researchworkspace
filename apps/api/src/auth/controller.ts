import {
  Catch,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Req,
  Res,
  UseFilters,
} from "@nestjs/common";
import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { basePath, Identity } from "./identity.js";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().min(12).max(128);
const token = z
  .string()
  .min(10)
  .max(2048)
  .regex(/^[\w.-]+$/);
const actions = {
  register: z.strictObject({
    name: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[^\p{Cc}]+$/u),
    email,
    password,
  }),
  login: z.strictObject({ email, password: z.string().min(1).max(128) }),
  "resend-verification": z.strictObject({ email }),
  "forgot-password": z.strictObject({ email }),
  "reset-password": z.strictObject({ token, newPassword: password }),
  "verify-email": z.strictObject({ token }),
  google: z.strictObject({}),
};

const titles = {
  invalid_input: "Periksa isian Anda.",
  not_found: "Halaman tidak tersedia.",
  invalid_credentials: "Email atau kata sandi salah.",
  verification_required: "Verifikasi alamat email Anda terlebih dahulu.",
  invalid_link: "Tautan tidak berlaku atau sudah kedaluwarsa.",
  unauthenticated: "Silakan masuk kembali.",
  forbidden: "Permintaan ditolak. Muat ulang halaman.",
  rate_limited: "Terlalu banyak percobaan. Coba lagi dalam 10 menit.",
  unavailable: "Layanan akun belum tersedia. Coba lagi nanti.",
};

function problem(
  reply: FastifyReply,
  status: number,
  code: keyof typeof titles,
) {
  if (status === 429) reply.header("Retry-After", "600");
  return reply
    .header("Cache-Control", "no-store")
    .type("application/problem+json")
    .code(status)
    .send({
      type: "urn:risetku:error:" + code,
      title: titles[code],
      status,
      code,
      requestId: randomUUID(),
    });
}

@Catch()
class AuthenticationErrors implements ExceptionFilter {
  catch(_error: unknown, host: ArgumentsHost) {
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    if (!reply.sent) return problem(reply, 503, "unavailable");
  }
}

function browserHeaders(request: FastifyRequest, reply: FastifyReply) {
  reply
    .header("Cache-Control", "no-store")
    .header("Referrer-Policy", "no-referrer");
  const headers = new Headers({ cookie: request.headers.cookie ?? "" });
  if (request.headers.origin) headers.set("origin", request.headers.origin);
  return headers;
}
function setCookies(reply: FastifyReply, response: Response) {
  for (const cookie of response.headers.getSetCookie())
    reply.header("set-cookie", cookie);
}

@Controller("api/v1")
@UseFilters(AuthenticationErrors)
export class AuthController {
  constructor(@Inject(Identity) private readonly identity: Identity) {}

  @Get("auth/config")
  config(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    browserHeaders(req, reply);
    const csrf = this.identity.bootstrap(req.headers.cookie);
    return reply.header("set-cookie", csrf.cookie).send({
      csrfToken: csrf.token,
      googleEnabled: !!this.identity.config.google,
      // Configuration permits HTTP only on development loopback hosts.
      ...(this.identity.config.origin.startsWith("http://")
        ? { localOrigin: this.identity.config.origin }
        : {}),
    });
  }

  @Get("session")
  async current(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    browserHeaders(req, reply);
    const session = await this.identity.session(req.headers.cookie ?? "");
    if (!session) return problem(reply, 401, "unauthenticated");
    const { accountId, name, email, expiresAt, csrfToken } = session;
    return reply.send({ accountId, name, email, expiresAt, csrfToken });
  }

  @Post("first-project-prompt")
  async firstProjectPrompt(
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    browserHeaders(req, reply);
    const id = this.identity;
    const session = await id.session(req.headers.cookie ?? "");
    if (!session) return problem(reply, 401, "unauthenticated");
    if (
      req.headers.origin !== id.config.origin ||
      !id.validCsrf(req.headers["x-csrf-token"], session.csrfToken)
    )
      return problem(reply, 403, "forbidden");
    const key = z.uuid().safeParse(req.headers["idempotency-key"]);
    if (!key.success) return problem(reply, 422, "invalid_input");

    // Concurrent tabs compete for one invitation. Replaying its key is safe.
    const result = await id.pool.query(
      `UPDATE authn."user" SET first_project_prompt_key=$2
       WHERE id=$1 AND (first_project_prompt_key IS NULL OR first_project_prompt_key=$2)`,
      [session.accountId, key.data],
    );
    // Only this account can reopen its local draft after signing in again.
    return reply.code(200).send({
      show: result.rowCount === 1,
      recoveryKey: id.digest("onboarding:v1:" + session.accountId),
    });
  }

  @Post(["logout", "logout-all"])
  async logout(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    browserHeaders(req, reply);
    const all = req.routeOptions.url?.endsWith("/logout-all");
    const action = all ? "logout-all" : "logout";
    const id = this.identity;
    const session = await id.session(req.headers.cookie ?? "");
    if (!session) return problem(reply, 401, "unauthenticated");
    if (
      req.headers.origin !== id.config.origin ||
      !id.validCsrf(req.headers["x-csrf-token"], session.csrfToken)
    ) {
      await id.record(action, "denied", session.accountId);
      return problem(reply, 403, "forbidden");
    }
    if (!z.uuid().safeParse(req.headers["idempotency-key"]).success)
      return problem(reply, 422, "invalid_input");
    await id.pool.query(
      all
        ? 'DELETE FROM authn.session WHERE "userId"=$1'
        : "DELETE FROM authn.session WHERE id=$1",
      [all ? session.accountId : session.sessionId],
    );
    await id.record(action, "ok", session.accountId);
    return reply
      .header("set-cookie", id.cookieHeader(id.cookie, "", 0))
      .code(204)
      .send();
  }

  @Post("auth/:action")
  async submit(
    @Param("action") key: string,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const headers = browserHeaders(req, reply);
    const id = this.identity;
    if (!Object.hasOwn(actions, key)) return problem(reply, 404, "not_found");
    const action = key as keyof typeof actions;
    if (
      req.headers.origin !== id.config.origin ||
      !id.validCsrf(
        req.headers["x-csrf-token"],
        id.bootstrap(req.headers.cookie).token,
      )
    ) {
      return problem(reply, 403, "forbidden");
    }
    const parsed = actions[action].safeParse(req.body);
    if (!parsed.success) return problem(reply, 422, "invalid_input");
    const input = parsed.data;
    const subject = "email" in input ? input.email : undefined;
    // Use the transport peer, never a user-supplied forwarding header.
    if (
      !(await id.take("peer:" + req.ip, 300)) ||
      (subject &&
        !(await id.take(action + ":" + subject, action === "login" ? 10 : 4)))
    ) {
      await id.record(action, "limited", subject);
      return problem(reply, 429, "rate_limited");
    }
    let path: string;
    let body: unknown = input;
    switch (action) {
      case "register":
        path = "/sign-up/email";
        break;
      case "login":
        path = "/sign-in/email";
        break;
      case "resend-verification":
        path = "/send-verification-email";
        break;
      case "forgot-password":
        path = "/request-password-reset";
        break;
      case "reset-password":
        path = "/reset-password";
        break;
      case "verify-email":
        path =
          "/verify-email?token=" +
          encodeURIComponent((input as { token: string }).token);
        body = undefined;
        break;
      case "google":
        if (!id.config.google) return problem(reply, 503, "unavailable");
        path = "/sign-in/social";
        body = {
          provider: "google",
          disableRedirect: true,
          callbackURL: id.config.origin + "/beranda",
          errorCallbackURL: id.config.origin + "/masuk",
        };
        break;
    }
    headers.set("content-type", "application/json");
    const response = await id.auth.handler(
      new Request(id.config.origin + basePath + path, {
        method: body ? "POST" : "GET",
        headers,
        body: JSON.stringify(body),
      }),
    );
    if (!response.ok) {
      await id.record(
        action,
        response.status >= 500 ? "error" : "denied",
        subject,
      );
      if (response.status >= 500) return problem(reply, 503, "unavailable");
      if (action === "login") {
        const result = (await response.json()) as { code?: string };
        if (result.code === "EMAIL_NOT_VERIFIED")
          return problem(reply, 403, "verification_required");
        return problem(reply, 401, "invalid_credentials");
      }
      if (action === "verify-email" || action === "reset-password")
        return problem(reply, 400, "invalid_link");
      return problem(reply, 422, "invalid_input");
    }
    await id.record(action, "ok", subject);
    setCookies(reply, response);
    if (action === "google") {
      const { url } = (await response.json()) as { url: string };
      if (new URL(url).origin !== "https://accounts.google.com")
        return problem(reply, 503, "unavailable");
      return reply.code(200).send({ url });
    }
    // Never forward Better Auth's JSON token or user record to the browser.
    return reply.code(204).send();
  }

  @Get("auth/callback/google")
  async google(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    const headers = browserHeaders(req, reply);
    const id = this.identity;
    if (!id.config.google) return problem(reply, 404, "not_found");
    if (!(await id.take("peer:" + req.ip, 300)))
      return problem(reply, 429, "rate_limited");
    const query = new URL(req.url, id.config.origin).search;
    const res = await id.auth.handler(
      new Request(id.config.origin + basePath + "/callback/google" + query, {
        headers,
      }),
    );
    const success =
      res.status >= 300 &&
      res.status < 400 &&
      res.headers.get("location") === id.config.origin + "/beranda";
    await id.record("google-callback", success ? "ok" : "denied");
    if (success) setCookies(reply, res);
    return reply
      .code(303)
      .header("location", success ? "/beranda" : "/masuk?google=gagal")
      .send();
  }
}
