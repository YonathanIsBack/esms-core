import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class OperationConditionUnsatisfiedException extends BaseException {
  constructor(cause: string) {
    super(HttpStatus.BAD_REQUEST, `Cannot process operation. Cause : ${cause}`);
  }
}
