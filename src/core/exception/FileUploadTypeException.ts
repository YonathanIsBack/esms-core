import { HttpStatus } from '@nestjs/common';
import { BaseException } from '../BaseException';

export class FileUploadTypeException extends BaseException {
  constructor(allowedTypes: string[]) {
    super(
      HttpStatus.BAD_REQUEST,
      `Uploaded file must be one of ${allowedTypes.join(', ')}`,
    );
  }
}
