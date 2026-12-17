import "reflect-metadata";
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
import { Database } from "./database.js";
import { ExtractionContract } from "./extraction-contract.js";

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

export async function createApp(config?: AuthConfig) {
  const app = await NestFactory.create<NestFastifyApplication>(
    config
      ? {
          module: AppModule,
          controllers: [AuthController],
          providers: [
            { provide: Identity, useFactory: () => new Identity(config) },
          ],
        }
      : AppModule,
    new FastifyAdapter({ bodyLimit: 1048576, trustProxy: false }),
    { logger: ["error", "warn"] },
  );
  app.enableShutdownHooks();
  return app;
}
