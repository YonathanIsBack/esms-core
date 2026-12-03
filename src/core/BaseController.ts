import type { Request } from 'express';
import { PaginationOptions } from './BaseService';
import { extractPaginationFromQuery, sanitizeSearchParam } from './queryParams';

export interface AuditableService {
  getAuditTrails(recordId: number): Promise<unknown[]>;
  getOneById(id: number): Promise<unknown>;
}

export abstract class BaseController {
  protected constructor(protected readonly service: AuditableService) {}

  async getAuditTrails(request: Request): Promise<unknown[]> {
    const recordId = this.extractRecordId(request);
    await this.service.getOneById(recordId);

    return this.service.getAuditTrails(recordId);
  }

  protected extractRecordId(request: Request): number {
    const recordIdParam = Object.entries(request.params).find(([paramName]) =>
      paramName.endsWith('Id'),
    );

    return Number(recordIdParam?.[1]);
  }

  protected extractPagination(
    request: Request,
    additionalOptions: Record<string, unknown> = {},
  ): PaginationOptions {
    return extractPaginationFromQuery(request.query, additionalOptions);
  }

  protected sanitizeSearchParam(
    searchParam: string | undefined,
  ): string | undefined {
    return sanitizeSearchParam(searchParam);
  }
}
