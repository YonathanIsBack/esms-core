import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { FieldRequiredException } from './exception/FieldRequiredException';
import { RecordValidationException } from './exception/RecordValidationException';

dayjs.extend(customParseFormat);

const ISO_DATE_LENGTH = 10;

export function validateRequiredField(
  fieldName: string,
  value: string | number | null | undefined,
): void {
  if (value == null) {
    throw new FieldRequiredException(fieldName);
  }

  if (typeof value === 'string' && value.trim() === '') {
    throw new FieldRequiredException(fieldName);
  }
}

export function validateDateRange(
  validFrom: string | Date,
  validTo: string | Date,
): void {
  if (dayjs(validTo).isBefore(dayjs(validFrom))) {
    throw new RecordValidationException(
      'Valid to must not be before valid from',
    );
  }
}

export function parseDateString(
  dateString: string,
  format: 'iso' | 'dd-mm-yyyy' = 'iso',
): Date {
  if (format === 'iso') {
    const isoDate = dayjs(dateString.substring(0, ISO_DATE_LENGTH));
    if (!isoDate.isValid()) {
      throw new RecordValidationException(`Invalid date ${dateString}`);
    }
    return isoDate.toDate();
  }

  const parsedDate = dayjs(dateString, 'DD-MM-YYYY', true);
  if (!parsedDate.isValid()) {
    throw new RecordValidationException(`Invalid date ${dateString}`);
  }
  return parsedDate.toDate();
}
