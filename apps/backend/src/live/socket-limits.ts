import { Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import { ModuleRef } from "@nestjs/core";
import { GraphQLModule } from "@nestjs/graphql";

/** Largest frame accepted on the GraphQL websocket. A larger one closes the socket with 1009. */
export const WS_MAX_PAYLOAD_BYTES = 64 * 1024;

interface SocketServer {
  options?: { maxPayload?: number };
}

/**
 * @nestjs/graphql creates the `ws` servers itself and takes no options, so they keep the `ws`
 * default maxPayload (100 MiB) for anyone, before any auth. `ws` reads `server.options.maxPayload`
 * on every upgrade, so setting it on the instances is enough.
 *
 * The instances are internal to the driver (`graphQlAdapter._subscriptionService`). If an upgrade
 * moves them, the API refuses to boot instead of running without a limit. Recheck on every
 * @nestjs/graphql / @nestjs/apollo upgrade (deploy-kit nestjs-api-baseline, realtime).
 */
@Injectable()
export class SocketLimits implements OnApplicationBootstrap {
  private readonly logger = new Logger(SocketLimits.name);

  constructor(private readonly moduleRef: ModuleRef) {}

  onApplicationBootstrap(): void {
    const graphql = this.moduleRef.get(GraphQLModule, { strict: false }) as unknown as {
      graphQlAdapter?: { _subscriptionService?: { wss?: SocketServer; subTransWs?: SocketServer } };
    };
    const service = graphql?.graphQlAdapter?._subscriptionService;
    if (!service?.wss?.options) {
      throw new Error(
        "GraphQL websocket server not found to apply maxPayload (did @nestjs/graphql change?). Refusing to boot without a limit.",
      );
    }
    for (const server of [service.wss, service.subTransWs]) {
      if (server?.options) server.options.maxPayload = WS_MAX_PAYLOAD_BYTES;
    }
    this.logger.log(`WebSocket /graphql: maxPayload ${WS_MAX_PAYLOAD_BYTES} bytes`);
  }
}
