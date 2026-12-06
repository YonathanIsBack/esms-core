# Project Context & Guidelines

## Overview
`esms-core` is the backend of the Electronic Service Management System: NestJS 11 on Express 5, TypeORM over MySQL. The base layer in `src/core/` is the product — optimistic concurrency (`rowversion`), automatic audit trail, pagination, JWT auth, pino logging, exception mapping and one response builder. Domain modules are written on top of it and double as reference material.

Two documents accompany this file:
- `docs/ARCHITECTURE.md` — human guide to the project structure.
- `.opencode/skills/esms-core/SKILL.md` — agent guide with copy-ready templates for every rule below.

## Stack
- Runtime: Node.js 20+, TypeScript (strict)
- Framework: NestJS 11 (`@nestjs/platform-express`, Express 5)
- ORM: TypeORM 0.3 (`mysql2`)
- Auth: JWT RS256 (`jsonwebtoken`), password storage with RSA (`RsaManager`)
- Logging: `pino` + `pino-roll` (daily rotation to `./logs`)
- Process manager: `pm2` (`ecosystem.config.js`)

## Directory Structure
- `src/core` — base layer: `BaseService`, `BaseController`, `AuditTrail.entity`, `BaseException`, `exception/`, `AuthGuard`, `HttpExceptionFilter`, `RequestContext`, `RequestContextMiddleware`, `TransactionInterceptor`, `logger`, `responseBuilder`, `queryParams`, `validations`, `ModelNames`, `base-service.check.ts`
- `src/constant` — `status/` and `action/` names per lifecycle resource
- `src/config` — `DatabaseConnection.ts` (`TypeOrmModule.forRootAsync`), `RsaManager.ts`
- `src/customer` - simple-resource reference
- `src/paymentmethod` - second simple resource (unique `method_name`, RESTRICT FK from invoice payments)
- `src/invoicepayment` - child of a service transaction, rows created by `generateInvoice`/`regenerateInvoice`; exposes `getAllByTransactionId` (ordered `dateGenerated ASC`) and `buildInvoicePayment` for the snake_case response shape. Legal operations per record: `cancel` while `GENERATED`, none otherwise.
- `src/servicetransaction` - lifecycle-resource reference
- `src/user` - auth
- `src/types`, `src/util` — shared DTO shapes and helpers
- `database` — `create-table.sql` (schema source of truth)

## Entry Point
`src/main.ts` creates the app from `AppModule`, installs `requestContextMiddleware` (`AsyncLocalStorage` store) and the global `HttpExceptionFilter`, then listens on `SERVER_PORT`. `src/app.module.ts` imports `ConfigModule`, `DatabaseConnection` and the domain modules, and registers `AuthGuard` as `APP_GUARD`.

## Request Lifecycle
1. `requestContextMiddleware` opens the store with `url` and `menuUrl` (`X-Menu-Url` header).
2. `AuthGuard` skips handlers decorated `@Public()`, otherwise verifies the Bearer token (RS256) and fills `username`/`userId` in the store.
3. Controller validates params/body/query and shapes the response; it declares the transaction boundary when several rows change.
4. Service runs business rules through `BaseService.save`/`update`, which enforce `rowversion` and write the audit entry.
5. `HttpExceptionFilter` maps `BaseException.statusCode` to `{ code, message }` and logs through pino.

## Routing
Every controller is authenticated unless its handler carries `@Public()`.

| Prefix | Controller | Public handlers |
|---|---|---|
| `/login` | `UserController` | `POST /login` |
| `/user` | `UserController` | `POST /user`, `POST /user/authenticate` |
| `/session` | `UserController` | `POST /session/verify` |
| `/customer` | `CustomerController` | — |
| `/payment-method` | `PaymentMethodController` | — |
| `/invoice-payment` | `InvoicePaymentController` | — |
| `/service-transaction` | `ServiceTransactionController` | — |

Child routes stay on their parent controller. Service transaction children are addressed by `:transactionCode`, not by id. Customer audit trail is `GET /customer/:customerId/audit-trail`.

Invoice payments are addressed by `:invoiceCode` (e.g. `INV-<timestamp>`). Service transaction children:

```
GET  /service-transaction/:transactionCode/invoice-payment           the open GENERATED invoice
GET  /service-transaction/:transactionCode/invoice-payments          every invoice, dateGenerated ASC
GET  /service-transaction/:transactionCode/invoice/plain             plain-text invoice
POST /service-transaction/:transactionCode/operation                 pay accepts multipart proof
```

`InvoicePaymentController` is list/detail/audit plus its own operation route: `GET /invoice-payment`, `GET /:invoiceCode`, `GET /:invoiceCode/audit-trail`, `GET /:invoiceCode/operation`, `POST /:invoiceCode/operation` (`cancel` only, while `GENERATED`). Rows are only created by `generateInvoice`/`regenerateInvoice`; `pay` still settles through the transaction operation route.

## Architecture

### BaseService (`src/core/BaseService.ts`)
Every domain service extends `BaseService<T>` and calls `super(<Entity>, repository, '<Entity Display Name>')`.

Provided:
- `save(data, transaction?)` — inserts with `rowversion: 1`, then writes an audit entry with action `save`
- `update(id, data, incomingRowVersion, actionOrTransaction?, transaction?)` — asserts existence, compares `rowversion`, increments it, refreshes `updatedAt`, writes an audit entry
- `getOneById(id, transaction?)`, `getOne(filter, transaction?)`
- `delete(id, transaction?)` - a foreign-key violation (mysql2 `ER_ROW_IS_REFERENCED_2` / `ER_ROW_IS_REFERENCED`, read from `driverError.code` first, then `error.code`) becomes `RecordIsUsedException`, naming the child table MySQL reports in `sqlMessage`
- `findAllPaginated(options, transaction?)` — count plus page query, ordered by `createdAt` descending
- `getOperations(id)`, `buildOperations(record)`
- `getAuditTrails(recordId)`, `buildAuditTrailExplanation(entry)`
- `buildAuditSource(recordId)`

Hooks subclasses override:
- `buildSearchWhereClause(searchParam, options)` — return a TypeORM `where` object, or `undefined`
- `buildListRelations()` — relation names loaded by `findAllPaginated`
- `getReadableColumnName(columnName)` — human readable audit labels
- `buildOperations(record)` — legal operations per status; may return a promise when the answer needs a database lookup

`compareRowVersion(current, incoming)` is a standalone export. `Operation`, `PaginationOptions`, `Pagination`, `PaginatedResult` are exported from the same file.

`transaction` is an `EntityManager`, resolved from the argument, then from the request store (set by `TransactionInterceptor`), then from the repository. A service never opens a transaction.

The `update` fourth parameter accepts either the action name or the transaction handle, so both call styles work and subclasses do not need to shadow the base signature.

### Concurrency
`rowversion` is the optimistic lock: `1` on insert, incremented on every update, compared before every write. A stale client gets `409 Record has been modified by another user`.

Never bypass `save`/`update` with a raw repository `save`/`update` on a domain table; that skips the rowversion check and silently overwrites concurrent changes.

### Pagination
All list endpoints are paginated. `PaginationOptions = { page?, limit?, searchParam?, ...extra }`, defaults `1` and `10`. `PaginatedResult<T> = { data: T[], pagination: { page, limit, total, totalPages } }`. Controllers call `okWithPagination(result.pagination, result.data)` so `data` stays an array.

### Audit Trail
`audit_trail_tbl` is append-only and written only by `BaseService.save`/`update`. Columns: `model`, `service_name`, `package_name`, `record_id`, `action`, `old_record`, `new_record`, `user_id`, `username`, plus five provenance columns.

Provenance has two layers:
- **Request origin** — the context middleware records `source_url` and `source_menu_url` on every entry.
- **Originating record** — `withAuditSource(source, callback)` from `src/core/RequestContext` attaches `source_id`, `source_service_name`, `source_package_name`.

Only wrap writes that mutate another entity's rows. The caller's own header write stays outside the scope.

Explanation rules: action `save` produces an empty explanation. Otherwise it reads `Username <username> do <action>` followed by a diff of `old_record` vs `new_record`, excluding `id`, `rowversion`, `createdAt` and `updatedAt`.

### BaseController (`src/core/BaseController.ts`)
Top-level controllers extend it and call `super(service)`. It provides `getAuditTrails(request)`, `extractRecordId(request)` (finds the param ending in `Id`), `extractPagination(request, extra?)` and `sanitizeSearchParam(param)`. Child-resource controllers do not extend it.

### Transactions
`TransactionInterceptor` opens the transaction, stores the `EntityManager` in the request store, commits on success and rolls back on error. It is bound on the controller handler with `@UseInterceptors(TransactionInterceptor)`. Nest interceptors do not run on service methods.

### Exceptions
`BaseException(statusCode, message)` is the base. `src/core/exception/` holds `EntityNotFoundException` (404), `EntityAlreadyExistException`, `FieldRequiredException`, `RecordValidationException`, `RecordIsUsedException`, `RecordModifiedException` (409), `NoOperationFoundException`, `OperationConditionUnsatisfiedException`, `FailedLoginException` (401), `SessionTokenNotValidException` (401) and `FileUploadTypeException`.

`HttpExceptionFilter` replies `<status>` with `{ code, message }` and logs through `src/core/logger.ts`.

## Coding Patterns
- Use **TypeScript** with explicit types on exported functions.
- The controller validates, sanitizes and shapes the response.
- Services hold business logic, the status flow and database access.
- Always use `src/core/responseBuilder.ts`; it is the only response builder.
- Do not add `try/catch` by default; throw a domain exception instead.
- Entities use PascalCase properties with snake_case column names.
- Controllers never pre-format dates; send the raw `Date` so it serialises as ISO 8601. Presentation belongs to the client.
- Every table has `id`, `rowversion`, `createdAt`, `updatedAt`, plus `status` where the entity has a lifecycle.
- `findAllPaginated` sorts by `createdAt`, so new entities must define it.
- Writes accept `transaction?: EntityManager` as the last parameter.
- A service injects another domain service only if it is `ServiceTransactionService`; any second hop belongs in the controller.
- Use `x == null` to check both `null` and `undefined`.
- No comments in code. Classes only for controllers and services.

## Domain Rules
ServiceTransaction status flow: `CREATED` -> `WAITING_FOR_PAYMENT` -> `PAID`, or `CANCELLED` from either open status. `PAID` and `CANCELLED` are terminal and expose no operations.

Operations: `generateInvoice`, `regenerateInvoice`, `pay`, `cancel`, `edit`.
- `CREATED` exposes `generateInvoice` and `cancel`. `generateInvoice` requires `paymentMethodId`, creates an `InvoicePayment` with status `GENERATED`, and moves the transaction to `WAITING_FOR_PAYMENT`.
- `WAITING_FOR_PAYMENT` exposes `pay`, `regenerateInvoice` and `cancel`. `regenerateInvoice` takes the same `paymentMethodId`, cancels the current `GENERATED` invoice through `cancelByTransactionId`, then creates a fresh one; the transaction stays `WAITING_FOR_PAYMENT`.
- `WAITING_FOR_PAYMENT` exposes `pay` and `cancel`. `pay` settles the matching `GENERATED` invoice (amount defaults to the transaction total; a supplied amount must match it), records proof and reference, and moves both rows to `PAID`.
- `cancel` from `WAITING_FOR_PAYMENT` also cancels the `GENERATED` invoice payment.
- `buildOperations` is async: it drops `pay` when the transaction is `WAITING_FOR_PAYMENT` but has no `GENERATED` invoice left (only possible after cancelling the invoice directly). Both the menu and the POST route use the same check, so a stale client gets `400 Operation pay does not exist or is not available`.

`pay` accepts JSON or `multipart/form-data`: the proof file comes in as the `proofOfPayment` field (jpeg/png/webp/pdf, 5 MB cap) and `operation` may be a JSON string in the form body. `FileInterceptor` is bound on the same route; `@types/multer` is not installed, so the file is typed locally as `{ mimetype, size, buffer }`.

The payment amount falls back to the sum of `serviceTransactionDtls[].price` when `totalPayment` is NULL — legacy transactions leave it NULL.

InvoicePayment statuses: `CREATED` (reserved, unused), `GENERATED`, `PAID`, `CANCELLED`. One service transaction has many invoice payments; a transaction has at most one `GENERATED` invoice at a time. Invoice payments are cancelled either directly (`POST /invoice-payment/:invoiceCode/operation` with `cancel`) or as a side effect of `regenerateInvoice` and transaction `cancel`. The transaction detail shows the most recent invoice by `dateGenerated` that is not `CANCELLED`, or `-` when none is left.

Header and details are editable through `PUT /service-transaction/:transactionCode` while the status is still `CREATED`; details are replaced wholesale and the whole edit is refused when any detail row already has a photo.

Status constants live in `src/constant/status/ServiceTransaction.ts`, operation names in `src/constant/action/ServiceTransaction.ts`. The service keeps a `Record<string, Operation[]>` map, overrides `buildOperations`, and `operation()` validates the legal set, calls `compareRowVersion`, then dispatches to a per-operation method that re-checks the current status.

Status-changing writes call `super.update(...)` with the operation action name so the audit entry records the operation, not `update`.

Sales-style multi-row creates open the transaction on the controller; `ServiceTransactionService.create` writes the header, then the details inside `withAuditSource`.

## Commands
- Build: `npm run build`
- Dev: `npm run start:dev`
- Type check: `npm run typecheck`
- Base-layer self-check: `npm run check`
- Schema: apply `database/create-table.sql` by hand; ask the user before any database change
- Lint: `npm run lint`
- Production: `npm run build` then `pm2 start ecosystem.config.js`

## Rules (DOs and DON'Ts)
- **DO** propose any live database change to the user and wait for approval before running it.
- **DO** extend `BaseService` and `BaseController` for new domain resources.
- **DO** throw the existing exceptions instead of inventing new ones.
- **DO** pass the `EntityManager` handle down when writing inside a transaction.
- **DO** accept `transaction?: EntityManager` as the last parameter of every service write method.
- **DO** route child resources through their parent controller.
- **DON'T** open a transaction inside a service; the controller owns the boundary.
- **DON'T** bypass `save`/`update` with a raw repository write on domain tables.
- **DON'T** refactor `BaseException.ts`, `HttpExceptionFilter.ts` or `responseBuilder.ts`.
- **DON'T** add a second response builder.
