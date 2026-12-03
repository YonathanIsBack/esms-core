import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class RecordValidationException extends BaseException {
  constructor(message: string) {
    super(HttpStatus.BAD_REQUEST, message);
  }
}
