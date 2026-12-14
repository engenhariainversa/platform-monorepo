import { env } from "./config/env";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { REQUEST_ID_HEADER } from "./common/request-context";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: env.CORS_ORIGINS.length > 0 ? env.CORS_ORIGINS : true,
    credentials: true,
    // The CMS shows the request id next to an unexpected error, for support.
    exposedHeaders: [REQUEST_ID_HEADER],
  });

  await app.listen(env.PORT);
  console.log(`🚀 NestJS Backend GraphQL API running at http://localhost:${env.PORT}/graphql`);
}
bootstrap();
