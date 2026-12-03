import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import RsaManager from '../config/RsaManager';
import { SessionTokenNotValidException } from './exception/SessionTokenNotValidException';
import { getRequestStore } from './RequestContext';

const PUBLIC_ROUTE_KEY = 'publicRoute';
const BEARER_PREFIX = 'Bearer ';

export function Public(): MethodDecorator {
  return SetMetadata(PUBLIC_ROUTE_KEY, true);
}

type TokenPayload = {
  username: string;
  userId?: number;
};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(
      PUBLIC_ROUTE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const authorization = request.headers.authorization;

    if (authorization == null || !authorization.startsWith(BEARER_PREFIX)) {
      throw new SessionTokenNotValidException();
    }

    const token = authorization.slice(BEARER_PREFIX.length);
    const payload = jwt.verify(token, RsaManager.getPublicKey(), {
      algorithms: ['RS256'],
    }) as TokenPayload;

    const store = getRequestStore();
    store.username = payload.username;
    store.userId = payload.userId ?? null;

    return true;
  }
}
