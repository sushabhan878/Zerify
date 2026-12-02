import { Injectable, NestMiddleware } from "@nestjs/common";
import { NextFunction, Request, Response } from "express";

/** Runs before guards so even rejected authentication responses cannot be stored. */
@Injectable()
export class PrivateApiCacheMiddleware implements NestMiddleware {
  use(_request: Request, response: Response, next: NextFunction) {
    response.setHeader("Cache-Control", "private, no-store");
    response.vary("Authorization");
    next();
  }
}
