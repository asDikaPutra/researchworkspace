import { Controller, Get, Inject, Req, Res, UseFilters } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { Identity } from "../auth/identity.js";
import { ProjectErrors } from "../projects/controller.js";
import { ProjectError, ProjectsService } from "../projects/service.js";

@Controller("api/v1/billing")
@UseFilters(ProjectErrors)
export class BillingController {
  constructor(
    @Inject(Identity) private readonly identity: Identity,
    @Inject(ProjectsService) private readonly projects: ProjectsService,
  ) {}

  @Get("entitlements")
  async entitlements(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    reply
      .header("Cache-Control", "no-store")
      .header("Referrer-Policy", "no-referrer");
    const session = await this.identity.session(req.headers.cookie ?? "");
    if (!session) throw new ProjectError(401, "unauthenticated");
    const entitlements = await this.projects.getEntitlements(session);
    return reply.code(200).send(entitlements);
  }
}
