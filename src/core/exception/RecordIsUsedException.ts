import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class RecordIsUsedException extends BaseException {
  constructor(childTableName: string) {
    super(
      HttpStatus.BAD_REQUEST,
      `Record is still used by ${childTableName} and cannot be deleted`,
    );
  }
}
