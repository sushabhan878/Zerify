import {
  Global,
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from "@nestjs/common";
import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { ReadCacheService } from "./read-cache.service";
import { PrivateApiCacheMiddleware } from "./private-api-cache.middleware";

@Global()
@Module({
  providers: [
    ReadCacheService,
    { provide: CACHE_MANAGER, useExisting: ReadCacheService },
  ],
  exports: [ReadCacheService, CACHE_MANAGER],
})
export class ReadCacheModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(PrivateApiCacheMiddleware)
      .forRoutes({ path: "{*path}", method: RequestMethod.ALL });
  }
}
