import { Controller, Get } from "@nestjs/common";

/**
 * Liveness for the compose healthcheck and the deploy: answers without auth and
 * without touching the database, so a slow database never restarts the container.
 */
@Controller("health")
export class HealthController {
  @Get()
  check(): { ok: true } {
    return { ok: true };
  }
}
