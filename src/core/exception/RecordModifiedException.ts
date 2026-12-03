import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class RecordModifiedException extends BaseException {
  constructor() {
    super(HttpStatus.CONFLICT, 'Record has been modified by another user');
  }
}
