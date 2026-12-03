import { NextFunction, Request, Response } from 'express';
import { createRequestStore, requestContext } from './RequestContext';

export function requestContextMiddleware(
  request: Request,
  _response: Response,
  next: NextFunction,
): void {
  const menuUrlHeader = request.headers['x-menu-url'];

  requestContext.run(
    createRequestStore({
      url: request.originalUrl,
      menuUrl: Array.isArray(menuUrlHeader)
        ? menuUrlHeader[0]
        : (menuUrlHeader ?? null),
    }),
    next,
  );
}
