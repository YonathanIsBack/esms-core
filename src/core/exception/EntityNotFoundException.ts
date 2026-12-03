import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class EntityNotFoundException extends BaseException {
  constructor(entityName: string) {
    super(
      HttpStatus.NOT_FOUND,
      `${entityName} does not exist or is not available`,
    );
  }
}
