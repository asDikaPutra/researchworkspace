import "reflect-metadata";
import {
  Controller,
  Get,
  Header,
  Inject,
  Module,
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
    if (!available)
      throw new ServiceUnavailableException({ status: "unavailable" });
    return { status: "ready" };
  }
}

@Module({
  controllers: [HealthController],
  providers: [Database, ExtractionContract],
})
class AppModule {}

export async function createApp() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ bodyLimit: 1048576, trustProxy: false }),
    { logger: ["error", "warn"] },
  );
  app.enableShutdownHooks();
  return app;
}
