import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class SessionTokenNotValidException extends BaseException {
  constructor() {
    super(HttpStatus.UNAUTHORIZED, 'Session token is not valid or has expired');
  }
}
