import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class NoOperationFoundException extends BaseException {
  constructor(operationName: string) {
    super(
      HttpStatus.BAD_REQUEST,
      `Operation ${operationName} does not exist or is not available`,
    );
  }
}
