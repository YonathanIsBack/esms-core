import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class FailedLoginException extends BaseException {
  constructor() {
    super(HttpStatus.UNAUTHORIZED, 'Invalid username or password');
  }
}
