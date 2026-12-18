import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { PoolConfig } from "pg";
import type { AuthConfig } from "./auth/config.js";
import { Identity } from "./auth/identity.js";
import { AuthController } from "./auth/controller.js";
import {
  Controller,
  Get,
  Header,
  Inject,
  Module,
  Optional,
  ServiceUnavailableException,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { BillingController } from "./billing/controller.js";
import { DATABASE_CONFIG, Database } from "./database.js";
import { ExtractionContract } from "./extraction-contract.js";
import { ProjectsController } from "./projects/controller.js";
import { ContextModel } from "./projects/context-model.js";
import { ContextExtractionService } from "./projects/context-extraction.js";
import { ProjectsService } from "./projects/service.js";

@Controller("health")
class HealthController {
  constructor(
    @Inject(Database) private readonly database: Pick<Database, "ready">,
    @Optional() @Inject(Identity) private readonly identity?: Identity,
  ) {}

  @Get("live")
  @Header("Cache-Control", "no-store")
  live() {
    return { status: "ok" };
  }

  @Get("ready")
  @Header("Cache-Control", "no-store")
  async ready() {
    const available = await this.database.ready().catch(() => false);
    if (
      !available ||
      (this.identity && !(await this.identity.ready().catch(() => false)))
    )
      throw new ServiceUnavailableException({ status: "unavailable" });
    return { status: "ready" };
  }
}

@Module({
  controllers: [HealthController],
  providers: [Database, ExtractionContract],
})
class AppModule {}

export async function createApp(
  config?: AuthConfig,
  databaseConfig?: PoolConfig,
) {
  const adapter = new FastifyAdapter({ bodyLimit: 1048576, trustProxy: false });
  adapter.getInstance().addHook("onSend", async (request, reply, payload) => {
    if (
      !request.url.startsWith("/api/v1/") ||
      reply.statusCode < 400 ||
      String(reply.getHeader("content-type") ?? "").includes("problem+json")
    ) {
      return payload;
    }
    const status = reply.statusCode;
    const mapped =
      status === 400
        ? {
            status: 400,
            code: "invalid_request",
            title: "Permintaan tidak terbaca.",
          }
        : status === 404
          ? {
              status: 404,
              code: "not_found",
              title: "Halaman tidak tersedia.",
            }
          : status === 413
            ? {
                status: 413,
                code: "too_large",
                title: "Muatan permintaan terlalu besar.",
              }
            : status === 415
              ? {
                  status: 415,
                  code: "unsupported_media",
                  title: "Jenis media permintaan harus application/json.",
                }
              : {
                  status: 503,
                  code: "unavailable",
                  title: "Layanan sementara tidak tersedia.",
                };
    reply
      .code(mapped.status)
      .header("Cache-Control", "no-store")
      .header("Referrer-Policy", "no-referrer")
      .header("content-type", "application/problem+json; charset=utf-8");
    return JSON.stringify({
      type: "urn:risetku:error:" + mapped.code,
      title: mapped.title,
      status: mapped.status,
      code: mapped.code,
      requestId: randomUUID(),
    });
  });
  const providers = [
    ...(databaseConfig
      ? [{ provide: DATABASE_CONFIG, useValue: databaseConfig }]
      : []),
    ...(config
      ? [
          { provide: Identity, useFactory: () => new Identity(config) },
          ProjectsService,
          ContextModel,
          ContextExtractionService,
        ]
      : []),
  ];
  const app = await NestFactory.create<NestFastifyApplication>(
    config || databaseConfig
      ? {
          module: AppModule,
          controllers: config
            ? [AuthController, BillingController, ProjectsController]
            : [],
          providers,
        }
      : AppModule,
    adapter,
    { logger: ["error", "warn"] },
  );
  app.enableShutdownHooks();
  return app;
}
