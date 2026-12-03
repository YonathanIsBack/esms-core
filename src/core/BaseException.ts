import { HttpException } from '@nestjs/common';

export class BaseException extends HttpException {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super({ code: statusCode, message }, statusCode);
    this.statusCode = statusCode;
  }
}
