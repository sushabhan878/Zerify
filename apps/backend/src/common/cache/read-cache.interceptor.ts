import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { from, lastValueFrom, mergeMap, Observable } from "rxjs";
import { Request, Response } from "express";
import { ReadCacheService } from "./read-cache.service";
import { mutationGroups, responseCachePolicy } from "./cache-policy";

@Injectable()
export class ReadCacheInterceptor implements NestInterceptor {
  constructor(private readonly cache: ReadCacheService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") return next.handle();
    const http = context.switchToHttp();
    const request = http.getRequest<
      Request & { user?: { id: string; role: string } }
    >();
    const response = http.getResponse<Response>();
    const path =
      request.path.replace(/^\/api\/v1/, "").replace(/\/$/, "") || "/";
    // The browser data cache is explicit; private HTTP responses never enter a CDN/disk cache.
    response.setHeader("Cache-Control", "private, no-store");
    response.vary("Authorization");
    if (
      ["POST", "PUT", "PATCH", "DELETE"].includes(request.method) ||
      /^\/(social|auth)\/[^/]+\/callback$/.test(path)
    ) {
      return next.handle().pipe(
        mergeMap(async (value) => {
          if (response.statusCode < 400)
            await this.cache.invalidate(mutationGroups(path));
          return value;
        }),
      );
    }
    const policy =
      request.method === "GET" ? responseCachePolicy(path) : undefined;
    if (!policy || (policy.private && !request.user?.id)) return next.handle();
    const query = new URLSearchParams(request.originalUrl.split("?")[1] || "");
    query.sort();
    const identity = policy.private
      ? `${request.user.id}:${request.user.role}`
      : "public";
    const prefix = path.startsWith("/reviews")
      ? "review:"
      : path === "/currencies"
        ? "reference:"
        : path.includes("analytics")
          ? "overview:"
          : "summary:";
    return from(
      this.cache.wrap(
        `${prefix}${identity}:${path}?${query}`,
        () => lastValueFrom(next.handle()),
        policy.ttl,
      ),
    );
  }
}
