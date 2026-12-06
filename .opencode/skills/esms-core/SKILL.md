---
name: ESMS Core (NestJS + TypeORM)
description: Use when adding, changing or reviewing any module in this NestJS 11 + TypeORM MySQL backend. Explains the BaseService/BaseController contract, rowversion concurrency, audit trail, pagination, routing, response and error rules that every resource must follow.
---

# ESMS Core — NestJS + TypeORM

`src/core/` is the base layer and it is the product: `BaseService`, `BaseController`, exceptions, `AuthGuard`, audit trail, pagination, response builder, transaction handling. Three worked examples:

- `customer` — the simple CRUD module. Copy its shape for any new simple resource.
- `paymentmethod` — the same shape with a unique name check and a RESTRICT foreign key.
- `servicetransaction` — the advanced module. Copy its shape only when you need status flow, operations, transactions and cross-entity audit sources.

`invoicepayment` is the code-addressed child pattern: addressed by its own code, list/detail/audit plus a single `cancel` operation while `GENERATED`, no create/update/delete, rows created by the parent's operation through a shared response mapper.

Never invent a new pattern when one of these already covers the case.

## 1. Decide which layer owns the change

| Concern | Owner |
|---|---|
| Reading and validating the request body, query and params | Controller |
| Shaping the response body | Controller |
| Declaring the transaction boundary | Controller (`@UseInterceptors(TransactionInterceptor)`) |
| Business rules, status checks, cross-entity side effects | Service |
| Database reads and writes | Service |
| Row shape and FK references | Entity |
| Human readable audit labels | Service (`getReadableColumnName`) |

A controller does not query the database. A service never touches `req` or `res`. A service never opens a transaction.

### Service depth rule

A domain service may call another domain service at most one level deep, and only `ServiceTransactionService` is allowed to. Every service it injects is a leaf:

```
ServiceTransactionService -> CustomerService, ServiceTransactionDtlService
```

All other services are leaves. If a feature needs a second hop, the hop goes in the controller. `BaseService` writing to `AuditTrail` is the only exception; it is framework infrastructure.

## 2. Adding a resource: the Customer path

Five files, in this order. Read `customer/CustomerService.ts`, `customer/CustomerController.ts`, `customer/model/Customer.entity.ts` and `customer/customer.module.ts` before writing anything.

### 2.1 Entity — `<module>/model/<Entity>.entity.ts`

```ts
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('<entity>_tbl')
export class <Entity> {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'name' })
  name: string;

  @Column({ name: 'rowversion', default: 1 })
  rowversion: number;

  @CreateDateColumn({ name: 'created_at', default: () => 'NOW()' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
```

Rules:
- PascalCase properties, snake_case column names, `*_tbl` table names.
- Always define `id`, `rowversion`, `createdAt`, `updatedAt`. Add `status` only when the entity has a lifecycle.
- `findAllPaginated` orders by `createdAt`; an entity without it breaks every list endpoint.
- Map relations with `@ManyToOne`/`@OneToMany` and keep the FK column next to the relation.
- Register the table name in `src/core/ModelNames.ts` when it can appear in a foreign-key error message.

### 2.2 DTO — `<module>/model/<Entity>Dto.ts`

A plain class that maps the request body onto the entity. It carries `rowversion` so an update can echo it back.

### 2.3 Service — `<module>/<Entity>Service.ts`

```ts
@Injectable()
export class <Entity>Service extends BaseService<<Entity>> {
  constructor(@InjectRepository(<Entity>) repository: Repository<<Entity>>) {
    super(<Entity>, repository, '<Entity Display Name>');
  }

  async getAll(options: PaginationOptions = {}) {
    return this.findAllPaginated(options);
  }

  protected override buildSearchWhereClause(
    searchParam: string | undefined,
  ): Record<string, unknown> | undefined {
    if (searchParam == null || searchParam === '') {
      return undefined;
    }

    return { name: Like(`%${searchParam}%`) };
  }

  async create(dto: <Entity>Dto, transaction?: EntityManager) {
    return this.save(dto.create<Entity>(), transaction);
  }

  async updateVehicle(
    id: number,
    dto: <Entity>Dto,
    rowversion: number,
    transaction?: EntityManager,
  ) {
    return super.update(id, dto.create<Entity>(), rowversion, 'update', transaction);
  }

  protected override getReadableColumnName(columnName: string): string {
    return { name: 'Name' }[columnName] ?? columnName;
  }
}
```

Rules:
- Always extend `BaseService` and call `super(<Entity>, repository, '<Display Name>')`.
- Always accept `transaction?: EntityManager` last on every write method and forward it.
- Always go through `save`/`update`. A raw repository `save`/`update` on a domain table skips the rowversion check.
- Override `buildSearchWhereClause(searchParam, options)` for search. It receives the whole options object.
- Override `getReadableColumnName` so audit explanations read `Customer Name` instead of `customerName`.
- Override `buildListRelations()` when the list must load relations.
- A guarded `update(id, dto, rowversion, transaction)` must not shadow the base signature. Name it differently (see `updateUser`) or keep the base parameter order.
- Entity display names for exceptions are the caller's job, not the service's.

### 2.4 Controller — `<module>/<Entity>Controller.ts`

```ts
@Controller('<prefix>')
export class <Entity>Controller extends BaseController {
  constructor(private readonly <entity>Service: <Entity>Service) {
    super(<entity>Service);
  }

  @Get()
  async getAll(@Req() request: Request) {
    const result = await this.<entity>Service.getAll(this.extractPagination(request));
    return okWithPagination(result.pagination, result.data);
  }

  @Get(':id/audit-trail')
  async getAuditTrail(@Req() request: Request) {
    return okWithBody(await this.getAuditTrails(request));
  }

  @Post()
  async create(@Body() dto: <Entity>Dto) {
    validateRequiredField('Name', dto.name);
    return createdWithBody(await this.<entity>Service.create(new <Entity>Dto(dto)));
  }

  @Delete(':id')
  async delete(@Param('id') id: number) {
    await this.<entity>Service.delete(id);
    return ok();
  }
}
```

Rules:
- Extend `BaseController` for top-level resources. Child resources do not extend it.
- Use `this.extractPagination(request)`; never hand-roll `page`/`limit`.
- Validate with `validateRequiredField` from `src/core/validations.ts`.
- Return through `responseBuilder` only.
- Add `@UseInterceptors(TransactionInterceptor)` when one request changes several rows.
- Add `@Public()` only when the handler must skip auth.
- Never `try/catch`; throw a domain exception.

### 2.5 Module

```ts
@Module({
  imports: [TypeOrmModule.forFeature([<Entity>])],
  controllers: [<Entity>Controller],
  providers: [<Entity>Service],
  exports: [<Entity>Service],
})
export class <Entity>Module {}
```

Register it in `src/app.module.ts`.

## 3. Resource with a lifecycle: the ServiceTransaction path

Additional pieces:

```
constant/status/<Resource>.ts      status names, frozen object
constant/action/<Resource>.ts      operation names, frozen object
```

The service holds one `Record<string, Operation[]>` map, overrides `buildOperations(record)`, and exposes:

```ts
async operation(
  operationName: string,
  transactionCode: string,
  additionalInformation: Record<string, unknown>,
  transaction?: EntityManager,
) {
  const record = await this.getTransaction(...);
  assertOperationAvailable(await this.buildOperations(record), operationName);
  compareRowVersion(record.rowversion, additionalInformation.rowversion as number);
  switch (operationName) { ... }
}
```

Rules:
- `buildOperations` may return a promise; `await` it everywhere it is called. Use that when an operation is only legal if some other row exists.
- `operation()` re-checks the current status inside each per-operation method before writing.
- Status-changing writes call `super.update(...)` with the operation action name, so the audit entry records the operation, not `update`.
- `compareRowVersion` runs before the write; a stale handle yields 409.
- Wrap writes that mutate another entity's rows in `withAuditSource(this.buildAuditSource(record.id), () => ...)`.
- The controller keeps the same routes but only passes `operationName` and the operation body down.
- An operation that carries a file adds `@UseInterceptors(FileInterceptor('proofOfPayment'))` next to `TransactionInterceptor`, types the file locally (`{ mimetype, size, buffer }` — `@types/multer` is not installed), validates the mime type and size, and accepts either a JSON body or `multipart/form-data` where `operation` is a JSON string.

## 4. Rowversion

`default: 1` on insert, incremented by `BaseService.update`, compared before every write. A mismatch throws `RecordModifiedException` -> 409 `Record has been modified by another user`. Clients round-trip `rowversion` on update.

## 5. Audit trail

`audit_trail_tbl` is append-only and written only by `BaseService.save`/`update`. It records `model`, `service_name`, `package_name`, `record_id`, `action`, `old_record`, `new_record`, `user_id`, `username`, and five provenance columns filled from the request store.

`GET /<resource>/:id/audit-trail` returns the last 10 entries, each with an `explanation`:

- `save` -> empty
- anything else -> `Username <username> do <action>, <Column> changed from <old> to <new>, ...`

`id`, `rowversion`, `createdAt`, `updatedAt` are excluded from the diff.

## 6. Transactions

`TransactionInterceptor` opens the transaction and stores the `EntityManager` in the request store. Bind it on the controller handler. Services resolve the manager from the store, and an explicit `transaction?: EntityManager` argument always wins.

Binding the interceptor on a service method does nothing; Nest interceptors only run on controllers.

## 7. Auth

`AuthGuard` is registered as `APP_GUARD` in `src/app.module.ts`. It verifies the `Bearer` token with RS256 and fills `username`/`userId` in the request store. Public handlers are decorated with `@Public()`: `POST /login`, `POST /user`, `POST /user/authenticate`, `POST /session/verify`.

Do not read the user from `req.user`. Call `getRequestStore()` from `src/core/RequestContext.ts`.

## 8. Pagination

- `PaginationOptions = { page?, limit?, searchParam?, ...extra }`, defaults `1` and `10`.
- Use `this.extractPagination(request)` in the controller, which sanitizes `searchParam`.
- Use `findAllPaginated` in the service.
- Return `okWithPagination(result.pagination, result.data)`, so `data` stays an array and `pagination` is a sibling.

## 9. Errors and responses

Throw, never catch:

| Exception | Status |
|---|---|
| `EntityNotFoundException` | 404 |
| `EntityAlreadyExistException` | 400 |
| `FieldRequiredException` | 400 |
| `RecordValidationException` | 400 |
| `RecordIsUsedException` | 400 |
| `RecordModifiedException` | 409 |
| `NoOperationFoundException` | 400 |
| `OperationConditionUnsatisfiedException` | 400 |
| `FailedLoginException` | 401 |
| `SessionTokenNotValidException` | 401 |
| `FileUploadTypeException` | 400 |

Responses come from `src/core/responseBuilder.ts`: `ok`, `okWithBody`, `createdWithBody`, `okWithPagination`, `badRequest`, `internalServerError`, `withStatusCode`. Each returns `{ code, message, data? }`.

`HttpExceptionFilter` maps an exception with a `statusCode` to `<status>` plus `{ code, message }`, and one without to `500`. Everything is logged through `src/core/logger.ts` (pino, daily rotation to `./logs`).

`BaseService.delete` turns a foreign-key violation into `RecordIsUsedException`. Detection reads `driverError.code` first (TypeORM wraps mysql2 errors in `QueryFailedError`), then `error.code`, and accepts `ER_ROW_IS_REFERENCED_2` or `ER_ROW_IS_REFERENCED`. The message names the referencing child table parsed from the driver `sqlMessage`, mapped through `ModelNames`. Any other driver error is rethrown untouched. `src/core/base-service.check.ts` asserts all three branches.

Do not refactor `BaseException.ts`, `HttpExceptionFilter.ts` or `responseBuilder.ts`. Do not add a second response builder.

## 10. Coding rules

- TypeScript strict, explicit types on exported functions.
- No comments in code.
- Classes only for controllers and services. Everything else is functional.
- No abbreviations in names.
- Use `x == null` to test null and undefined together.
- Configuration comes from `.env` through `@nestjs/config`, read where used.
- Do not add a dependency when the standard library or an installed package already covers it.

## 11. Before you finish

1. `npm run typecheck` passes.
2. `npm run check` passes.
3. The module is registered in `src/app.module.ts`, or the route is added to the existing controller.
4. Every service write method accepts `transaction?: EntityManager` last, and the service injects no domain service unless it is `ServiceTransactionService`.
5. The entity has `createdAt` and `rowversion`.
6. `getReadableColumnName` covers every column a user will see in the audit trail.
7. Duplicate checks exist on create and, excluding self, on update.
8. `audit-trail` is routed when the controller extends `BaseController`.
