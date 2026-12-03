import { HttpStatus } from '@nestjs/common';

export type ResponseBody = {
  code: number;
  message: string;
  data?: unknown;
  pagination?: unknown;
};

export function withStatusCode(
  statusCode: number,
  message: string,
  data?: unknown,
): ResponseBody {
  return data === undefined
    ? { code: statusCode, message }
    : { code: statusCode, message, data };
}

export function ok(): ResponseBody {
  return withStatusCode(HttpStatus.OK, 'OK');
}

export function okWithBody(data: unknown): ResponseBody {
  return withStatusCode(HttpStatus.OK, 'OK', data);
}

export function createdWithBody(data: unknown): ResponseBody {
  return withStatusCode(HttpStatus.CREATED, 'Created', data);
}

export function okWithPagination(
  pagination: unknown,
  data: unknown[],
): ResponseBody {
  return {
    code: HttpStatus.OK,
    message: 'OK',
    data,
    pagination,
  } as ResponseBody;
}

export function badRequest(message: string): ResponseBody {
  return withStatusCode(HttpStatus.BAD_REQUEST, message);
}

export function internalServerError(message: string): ResponseBody {
  return withStatusCode(HttpStatus.INTERNAL_SERVER_ERROR, message);
}
