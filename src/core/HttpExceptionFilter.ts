import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { BaseException } from './BaseException';
import { logger } from './logger';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const statusCode = this.resolveStatusCode(exception);

    logger.error(
      {
        method: request.method,
        url: request.url,
        statusCode,
      },
      exception instanceof Error
        ? (exception.stack ?? exception.message)
        : JSON.stringify(exception),
    );

    response.status(statusCode).json({
      code: statusCode,
      message: this.resolveMessage(exception),
    });
  }

  private resolveStatusCode(exception: unknown): number {
    if (exception instanceof BaseException) {
      return exception.statusCode;
    }

    if (exception instanceof HttpException) {
      return exception.getStatus();
    }

    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private resolveMessage(exception: unknown): string {
    if (exception instanceof BaseException) {
      return exception.message;
    }

    if (exception instanceof HttpException) {
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        return exceptionResponse;
      }

      return (
        (exceptionResponse as { message?: string }).message ?? exception.message
      );
    }

    return 'Internal server error';
  }
}
