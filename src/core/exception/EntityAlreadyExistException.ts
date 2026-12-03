import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class EntityAlreadyExistException extends BaseException {
  constructor(property: string, entityName: string) {
    super(
      HttpStatus.BAD_REQUEST,
      `${entityName} with the same ${property} already exists`,
    );
  }
}
