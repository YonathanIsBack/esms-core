import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class FieldRequiredException extends BaseException {
  constructor(fieldName: string) {
    super(HttpStatus.BAD_REQUEST, `${fieldName} is required`);
  }
}
