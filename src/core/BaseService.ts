import {
  DeepPartial,
  EntityManager,
  EntityTarget,
  ObjectLiteral,
  Repository,
} from 'typeorm';
import { AuditTrail, AuditTrailEntry } from './AuditTrail.entity';
import { EntityNotFoundException } from './exception/EntityNotFoundException';
import { RecordIsUsedException } from './exception/RecordIsUsedException';
import { RecordModifiedException } from './exception/RecordModifiedException';
import { getModelName } from './ModelNames';
import { currentEntityManager, getRequestStore } from './RequestContext';

export type Operation = {
  operationName: string;
  displayName: string;
};

export type PaginationOptions = {
  page?: number;
  limit?: number;
  searchParam?: string;
} & Record<string, unknown>;

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type PaginatedResult<T> = {
  data: T[];
  pagination: Pagination;
};

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const AUDIT_TRAIL_LIMIT = 10;
const EXCLUDED_AUDIT_COLUMNS = ['id', 'rowversion', 'createdAt', 'updatedAt'];

export function compareRowVersion(
  currentRowVersion: number | null | undefined,
  incomingRowVersion: number | null | undefined,
): void {
  if (currentRowVersion !== incomingRowVersion) {
    throw new RecordModifiedException();
  }
}

export abstract class BaseService<T extends ObjectLiteral> {
  protected constructor(
    protected readonly entityTarget: EntityTarget<T>,
    protected readonly repository: Repository<T>,
    protected readonly entityName: string,
  ) {}

  protected getManager(transaction?: EntityManager): EntityManager {
    return transaction ?? currentEntityManager() ?? this.repository.manager;
  }

  protected getRepository(transaction?: EntityManager): Repository<T> {
    const manager = this.getManager(transaction);

    if (manager === this.repository.manager) {
      return this.repository;
    }

    return manager.getRepository(this.entityTarget);
  }

  protected getTableName(): string {
    return this.repository.metadata.tableName;
  }

  protected buildSearchWhereClause(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    searchParam: string | undefined,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    options: PaginationOptions,
  ): Record<string, unknown> | undefined {
    return undefined;
  }

  protected buildListRelations(): string[] | undefined {
    return undefined;
  }

  protected getReadableColumnName(columnName: string): string {
    return columnName;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected buildOperations(record: T): Operation[] | Promise<Operation[]> {
    return [];
  }

  buildAuditSource(recordId: number) {
    return {
      id: recordId,
      serviceName: this.constructor.name,
      packageName: this.getTableName(),
    };
  }

  async getOneById(id: number, transaction?: EntityManager): Promise<T> {
    const record = await this.getRepository(transaction).findOne({
      where: { id } as never,
    });

    if (record == null) {
      throw new EntityNotFoundException(this.entityName);
    }

    return record;
  }

  async getOne(
    filter: Record<string, unknown>,
    transaction?: EntityManager,
  ): Promise<T> {
    const record = await this.getRepository(transaction).findOne({
      where: filter as never,
    });

    if (record == null) {
      throw new EntityNotFoundException(this.entityName);
    }

    return record;
  }

  async save(data: DeepPartial<T>, transaction?: EntityManager): Promise<T> {
    const record = await this.getRepository(transaction).save({
      ...data,
      rowversion: 1,
    } as DeepPartial<T>);

    await this.writeAuditTrail('save', null, record, transaction);

    return record;
  }

  async update(
    id: number,
    data: DeepPartial<T>,
    incomingRowVersion: number,
    actionOrTransaction?: string | EntityManager,
    transaction?: EntityManager,
  ): Promise<T> {
    const action =
      typeof actionOrTransaction === 'string' ? actionOrTransaction : 'update';
    const writeTransaction =
      typeof actionOrTransaction === 'string'
        ? transaction
        : actionOrTransaction;
    const existingRecord = await this.getOneById(id, writeTransaction);

    compareRowVersion(
      (existingRecord as Record<string, number>).rowversion,
      incomingRowVersion,
    );

    const definedData = Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined),
    );
    const updatedRecord = await this.getRepository(writeTransaction).save({
      ...existingRecord,
      ...definedData,
      rowversion: (existingRecord as Record<string, number>).rowversion + 1,
      updatedAt: new Date(),
    } as DeepPartial<T>);

    await this.writeAuditTrail(
      action,
      existingRecord,
      updatedRecord,
      writeTransaction,
    );

    return updatedRecord;
  }

  async delete(id: number, transaction?: EntityManager): Promise<void> {
    try {
      await this.getRepository(transaction).delete({ id } as never);
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new RecordIsUsedException(
          getModelName(getReferencingTableName(error) ?? this.getTableName()),
        );
      }

      throw error;
    }
  }

  async findAllPaginated<TResult = T>(
    options: PaginationOptions = {},
    transaction?: EntityManager,
  ): Promise<PaginatedResult<TResult>> {
    const page = options.page ?? DEFAULT_PAGE;
    const limit = options.limit ?? DEFAULT_LIMIT;
    const where = this.buildSearchWhereClause(options.searchParam, options);

    const [data, total] = await this.getRepository(transaction).findAndCount({
      where: where as never,
      relations: this.buildListRelations(),
      order: { createdAt: 'DESC' } as never,
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data: data as unknown as TResult[],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getOperations(
    id: number,
    transaction?: EntityManager,
  ): Promise<Operation[]> {
    const record = await this.getOneById(id, transaction);

    return await this.buildOperations(record);
  }

  async getAuditTrails(
    recordId: number,
    transaction?: EntityManager,
  ): Promise<AuditTrailEntry[]> {
    const entries = await this.getManager(transaction)
      .getRepository(AuditTrail)
      .find({
        where: { model: this.getTableName(), recordId },
        order: { id: 'DESC' },
        take: AUDIT_TRAIL_LIMIT,
      });

    return entries.map((entry) => ({
      ...entry,
      explanation: this.buildAuditTrailExplanation(entry),
    }));
  }

  buildAuditTrailExplanation(auditTrail: AuditTrail): string {
    if (auditTrail.action === 'save') {
      return '';
    }

    const differences = this.buildDifferencesExplanation(
      auditTrail.oldRecord,
      auditTrail.newRecord,
    );

    return this.buildUserActionExplanation(
      auditTrail.username,
      auditTrail.action,
      differences,
    );
  }

  private buildUserActionExplanation(
    username: string | null,
    action: string,
    differences: string,
  ): string {
    const headline = `Username ${username ?? ''} do ${action}`;

    return differences === '' ? headline : `${headline}, ${differences}`;
  }

  private buildDifferencesExplanation(
    oldRecord: string | null,
    newRecord: string | null,
  ): string {
    if (oldRecord == null || newRecord == null) {
      return '';
    }

    const oldValues = JSON.parse(oldRecord) as Record<string, unknown>;
    const newValues = JSON.parse(newRecord) as Record<string, unknown>;

    return Object.keys(newValues)
      .filter((columnName) => !EXCLUDED_AUDIT_COLUMNS.includes(columnName))
      .filter((columnName) => oldValues[columnName] !== newValues[columnName])
      .map(
        (columnName) =>
          `${this.getReadableColumnName(columnName)} changed from ${formatValue(
            oldValues[columnName],
          )} to ${formatValue(newValues[columnName])}`,
      )
      .join(', ');
  }

  private async writeAuditTrail(
    action: string,
    oldRecord: T | null,
    newRecord: T,
    transaction?: EntityManager,
  ): Promise<void> {
    const store = getRequestStore();
    const auditTrailRepository =
      this.getManager(transaction).getRepository(AuditTrail);

    await auditTrailRepository.save(
      auditTrailRepository.create({
        model: this.getTableName(),
        serviceName: this.constructor.name,
        packageName: this.entityName,
        recordId: (newRecord as Record<string, number>).id,
        action,
        oldRecord: oldRecord == null ? null : JSON.stringify(oldRecord),
        newRecord: JSON.stringify(newRecord),
        userId: store.userId,
        username: store.username,
        sourceId: store.source?.id ?? null,
        sourceServiceName: store.source?.serviceName ?? null,
        sourcePackageName: store.source?.packageName ?? null,
        sourceUrl: store.url,
        sourceMenuUrl: store.menuUrl,
      }),
    );
  }
}

function formatValue(value: unknown): string {
  if (value == null) {
    return value === null ? 'null' : 'undefined';
  }

  return typeof value === 'string' ? value : JSON.stringify(value);
}

function isForeignKeyViolation(error: unknown): boolean {
  const code = getDriverCode(error);

  return code === 'ER_ROW_IS_REFERENCED_2' || code === 'ER_ROW_IS_REFERENCED';
}

function getDriverCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }

  const driverError = (error as { driverError?: unknown }).driverError;

  if (typeof driverError === 'object' && driverError !== null) {
    const driverCode = (driverError as { code?: unknown }).code;

    if (typeof driverCode === 'string') {
      return driverCode;
    }
  }

  const code = (error as { code?: unknown }).code;

  return typeof code === 'string' ? code : undefined;
}

function getReferencingTableName(error: unknown): string | undefined {
  const driverError =
    typeof error === 'object' && error !== null
      ? (error as { driverError?: unknown }).driverError
      : undefined;
  const message =
    typeof driverError === 'object' && driverError !== null
      ? (driverError as { sqlMessage?: unknown }).sqlMessage
      : undefined;
  const text = typeof message === 'string' ? message : undefined;

  if (text == null) {
    return undefined;
  }

  const match = /`[^`]+`\.`([^`]+)`/.exec(text);

  return match?.[1];
}
