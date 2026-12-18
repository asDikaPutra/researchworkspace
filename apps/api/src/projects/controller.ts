import { ContextExtractionService } from "./context-extraction.js";
import { extractionSchema } from "./context-model.js";
import { changeSchema, initialFields } from "./workspace.js";
import {
  Catch,
  Controller,
  Get,
  HttpException,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Req,
  Res,
  UseFilters,
} from "@nestjs/common";
import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { Identity } from "../auth/identity.js";
import { ProjectError, ProjectsService } from "./service.js";
import type { ProjectProblemCode } from "./service.js";

const titles: Record<ProjectProblemCode, string> = {
  extraction_blocked:
    "Ekstraksi AI tidak tersedia untuk pedoman, paket, atau model yang dipilih. Kamu tetap bisa mengisi sendiri.",
  extraction_failed:
    "Tidak ada kutipan yang bisa diverifikasi. Periksa teks atau lengkapi konteks secara manual. Kuota tidak terpakai.",
  extraction_unknown:
    "Status permintaan belum pasti. Satu unit kuota ditahan untuk pemeriksaan. Jangan kirim ulang.",
  sensitive_input:
    "Hapus identitas pribadi, data responden, dan kredensial dari kutipan sebelum melanjutkan.",
  quota_unavailable:
    "Kuota tinjauan tidak tersedia. Kamu bisa melanjutkan tanpa AI.",
  extraction_busy:
    "Permintaan sedang diproses atau terlalu sering. Tunggu sebentar sebelum mencoba kembali.",
  duplicate_source: "DOI ini sudah ada di pustaka proyek.",
  workspace_changed:
    "Ada perubahan dari sesi lain. Salin suntinganmu sebelum memuat ulang.",
  invalid_request: "Permintaan tidak terbaca.",
  unauthenticated: "Silakan masuk kembali.",
  forbidden: "Permintaan ditolak. Muat ulang halaman.",
  policy_restricted:
    "Pengaturan tidak boleh melonggarkan kebijakan institusi atau batas pedoman.",
  not_found: "Proyek tidak tersedia.",
  stale_version: "Versi proyek sudah berubah. Muat ulang versi terbaru.",
  request_conflict: "Kunci permintaan sudah dipakai dengan isi berbeda.",
  project_archived:
    "Proyek diarsipkan. Pulihkan proyek sebelum mengubah rinciannya.",
  project_busy:
    "Proyek masih memiliki pekerjaan aktif atau saldo tertahan sebelum dapat diarsipkan.",
  too_large: "Muatan permintaan terlalu besar.",
  unsupported_media: "Jenis media permintaan harus application/json.",
  invalid_input: "Periksa isian Anda.",
  unavailable: "Layanan proyek belum tersedia. Coba lagi nanti.",
};

function privateHeaders(reply: FastifyReply) {
  reply
    .header("Cache-Control", "no-store")
    .header("Referrer-Policy", "no-referrer");
}

function problem(
  reply: FastifyReply,
  status: number,
  code: ProjectProblemCode,
  currentVersion?: number,
) {
  privateHeaders(reply);
  const body: {
    type: string;
    title: string;
    status: number;
    code: ProjectProblemCode;
    requestId: string;
    currentVersion?: number;
  } = {
    type: "urn:risetku:error:" + code,
    title: titles[code],
    status,
    code,
    requestId: randomUUID(),
  };
  if (currentVersion !== undefined) body.currentVersion = currentVersion;
  return reply.type("application/problem+json").code(status).send(body);
}

@Catch()
export class ProjectErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    if (reply.sent) return;
    if (error instanceof ProjectError) {
      return problem(reply, error.status, error.code, error.currentVersion);
    }
    const status =
      error instanceof HttpException
        ? error.getStatus()
        : error && typeof error === "object" && "statusCode" in error
          ? Number((error as { statusCode?: unknown }).statusCode)
          : undefined;
    if (status === 400) return problem(reply, 400, "invalid_request");
    if (status === 413) return problem(reply, 413, "too_large");
    if (status === 415) return problem(reply, 415, "unsupported_media");
    if (status === 404) return problem(reply, 404, "not_found");
    return problem(reply, 503, "unavailable");
  }
}

const nonBlankText = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}]+$/u)
    .refine((value) => /\S/.test(value));

function hasDisallowedControlChar(value: string) {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127
    ) {
      return true;
    }
  }
  return false;
}

const nonBlankMultilineText = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !hasDisallowedControlChar(value) && /\S/.test(value));

const uuidSchema = z.uuid();
const stageSchema = z.enum(["explore", "proposal", "revision", "seminar"]);
const aiModeSchema = z.enum(["manual", "review", "draft"]);

const guidelineSchema = z.strictObject({
  origin: nonBlankText(120),
  maximumMode: aiModeSchema,
  rules: nonBlankMultilineText(4000),
});

const policyUpdateSchema = z.strictObject({
  baseVersion: z.number().int().min(1).max(2147483647),
  aiMode: aiModeSchema,
  guideline: guidelineSchema.optional(),
  confirm: z.literal(true),
});

const listQuerySchema = z.strictObject({
  archived: z.enum(["true", "false"]).optional(),
  q: nonBlankText(100).optional(),
  limit: z
    .string()
    .regex(/^[1-9]\d{0,2}$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(100))
    .optional(),
  cursor: z.string().min(1).max(1024).optional(),
});

const newProjectSchema = z.strictObject({
  ...initialFields,
  name: nonBlankText(140),
  degree: z.enum(["S1", "S2"]),
  field: nonBlankText(120).optional(),
  language: z.enum(["id", "en"]),
  stage: stageSchema,
});

const updateProjectSchema = z.strictObject({
  baseVersion: z.number().int().min(1).max(2147483647),
  name: nonBlankText(140),
  stage: stageSchema,
  archived: z.boolean(),
});

function isJsonMediaType(header: string | undefined) {
  if (!header) return false;
  const media = header.split(";")[0]?.trim().toLowerCase();
  return media === "application/json" || media === "application/problem+json";
}

@Controller("api/v1/projects")
@UseFilters(ProjectErrors)
export class ProjectsController {
  constructor(
    @Inject(Identity) private readonly identity: Identity,
    @Inject(ProjectsService) private readonly projects: ProjectsService,
    @Inject(ContextExtractionService)
    private readonly extraction: ContextExtractionService,
  ) {}

  private async authenticate(req: FastifyRequest, reply: FastifyReply) {
    privateHeaders(reply);
    const session = await this.identity.session(req.headers.cookie ?? "");
    if (!session) throw new ProjectError(401, "unauthenticated");
    return session;
  }

  private assertMutation(
    req: FastifyRequest,
    session: { csrfToken: string },
  ): string {
    if (
      req.headers.origin !== this.identity.config.origin ||
      !this.identity.validCsrf(req.headers["x-csrf-token"], session.csrfToken)
    ) {
      throw new ProjectError(403, "forbidden");
    }
    if (!isJsonMediaType(req.headers["content-type"])) {
      throw new ProjectError(415, "unsupported_media");
    }
    const key = uuidSchema.safeParse(req.headers["idempotency-key"]);
    if (!key.success) throw new ProjectError(422, "invalid_input");
    return key.data;
  }

  @Get()
  async list(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    const session = await this.authenticate(req, reply);
    const parsed = listQuerySchema.safeParse(req.query ?? {});
    if (!parsed.success) throw new ProjectError(422, "invalid_input");
    const page = await this.projects.list(session, {
      archived: parsed.data.archived === "true",
      q: parsed.data.q,
      limit: parsed.data.limit ?? 25,
      cursor: parsed.data.cursor,
    });
    return reply.code(200).send(page);
  }

  @Post()
  async create(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    const session = await this.authenticate(req, reply);
    const key = this.assertMutation(req, session);
    const parsed = newProjectSchema.safeParse(req.body);
    if (!parsed.success) throw new ProjectError(422, "invalid_input");
    const project = await this.projects.create(session, key, parsed.data);
    return reply.code(201).send(project);
  }

  @Get(":projectId")
  async get(
    @Param("projectId") rawId: string,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const session = await this.authenticate(req, reply);
    const id = uuidSchema.safeParse(rawId);
    if (!id.success) throw new ProjectError(422, "invalid_input");
    const project = await this.projects.get(session, id.data);
    return reply.code(200).send(project);
  }

  @Patch(":projectId")
  async update(
    @Param("projectId") rawId: string,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const session = await this.authenticate(req, reply);
    const key = this.assertMutation(req, session);
    const id = uuidSchema.safeParse(rawId);
    if (!id.success) throw new ProjectError(422, "invalid_input");
    const parsed = updateProjectSchema.safeParse(req.body);
    if (!parsed.success) throw new ProjectError(422, "invalid_input");
    const project = await this.projects.update(
      session,
      id.data,
      key,
      parsed.data,
    );
    return reply.code(200).send(project);
  }

  @Get(":projectId/context-extraction")
  async extractionOptions(
    @Param("projectId") raw: string,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const session = await this.authenticate(req, reply);
    const id = uuidSchema.safeParse(raw);
    if (!id.success) throw new ProjectError(422, "invalid_input");
    return reply
      .code(200)
      .send(await this.extraction.options(session, id.data));
  }
  @Post(":projectId/context-extraction")
  async extractContext(
    @Param("projectId") raw: string,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const session = await this.authenticate(req, reply);
    const key = this.assertMutation(req, session);
    const id = uuidSchema.safeParse(raw),
      input = extractionSchema.safeParse(req.body);
    if (!id.success || !input.success)
      throw new ProjectError(422, "invalid_input");
    const result = await this.extraction.extract(
      session,
      id.data,
      key,
      input.data,
      async () => {
        const current = await this.identity.session(req.headers.cookie ?? "");
        return current?.sessionId === session.sessionId && !reply.raw.destroyed;
      },
    );
    return reply.code(200).send(result);
  }
  @Get(":projectId/workspace")
  async workspace(
    @Param("projectId") raw: string,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const session = await this.authenticate(req, reply);
    const id = uuidSchema.safeParse(raw);
    if (!id.success) throw new ProjectError(422, "invalid_input");
    return reply
      .code(200)
      .send(await this.projects.workspace(session, id.data));
  }
  @Post(":projectId/workspace")
  async changeWorkspace(
    @Param("projectId") raw: string,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const session = await this.authenticate(req, reply);
    const key = this.assertMutation(req, session);
    const id = uuidSchema.safeParse(raw),
      input = changeSchema.safeParse(req.body);
    if (!id.success || !input.success)
      throw new ProjectError(422, "invalid_input");
    return reply.code(200).send(
      await this.projects.workspace(session, id.data, {
        key,
        input: input.data,
      }),
    );
  }

  @Get(":projectId/policy")
  async getPolicy(
    @Param("projectId") rawId: string,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const session = await this.authenticate(req, reply);
    const id = uuidSchema.safeParse(rawId);
    if (!id.success) throw new ProjectError(422, "invalid_input");
    const policy = await this.projects.getPolicy(session, id.data);
    return reply.code(200).send(policy);
  }

  @Put(":projectId/policy")
  async setPolicy(
    @Param("projectId") rawId: string,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const session = await this.authenticate(req, reply);
    const key = this.assertMutation(req, session);
    const id = uuidSchema.safeParse(rawId);
    if (!id.success) throw new ProjectError(422, "invalid_input");
    const parsed = policyUpdateSchema.safeParse(req.body);
    if (!parsed.success) throw new ProjectError(422, "invalid_input");
    const policy = await this.projects.setPolicy(
      session,
      id.data,
      key,
      parsed.data,
    );
    return reply.code(200).send(policy);
  }
}
