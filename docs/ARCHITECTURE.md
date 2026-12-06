# ESMS Core — Architecture Guide

`esms-core` is the backend of the Electronic Service Management System: NestJS 11 on Express 5, TypeORM over MySQL. The base layer (`src/core/`) is the product — it gives every resource optimistic concurrency, an automatic audit trail, pagination, JWT auth, logging and error handling. Domain modules (`customer`, `servicetransaction`, `user`) are built on top of it and double as reference material.

- `Customer` — the simple resource reference: list, read, create, update, delete, audit trail.
- `ServiceTransaction` — the advanced reference: status flow, operations, header + child rows, cross-entity audit provenance.

Everything in the base layer is framework infrastructure. Domain code never duplicates it.

---

## 1. Quick start

```
cp .env.example .env          # fill DATABASE_* and SERVER_PORT
npm install
npm run start:dev             # nest start --watch
npm run typecheck             # node node_modules/typescript/bin/tsc --noEmit
npm run check                 # base-layer self-check, no database needed
npm run build && npm run start:prod
```

`.env` keys: `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_NAME`, `DATABASE_LOGGING`, `LOG_LEVEL`, `SERVER_PORT`.

---

## 2. Request lifecycle

```
HTTP request
  |
  |-- requestContextMiddleware        src/core/RequestContextMiddleware.ts
  |     opens AsyncLocalStorage store { userId, username, url, menuUrl }
  |
  |-- AuthGuard (APP_GUARD)           src/core/AuthGuard.ts
  |     skips @Public() handlers
  |     verifies the Bearer token, fills username/userId in the store
  |
  |-- controller                      <module>/<Resource>Controller.ts
  |     validates body, query and params
  |     extends BaseController for top-level resources
  |     binds TransactionInterceptor when several rows change
  |
  |-- service                         <module>/<Resource>Service.ts
  |     business rules, status checks, cross-entity side effects
  |     extends BaseService, every write goes through save/update
  |
  |-- entity                          <module>/model/<Resource>.entity.ts
  |     TypeORM table definition
  |
  |-- HttpExceptionFilter               src/core/HttpExceptionFilter.ts
  |     maps BaseException.statusCode to the response
  |     logs through src/core/logger.ts, anything else becomes 500
```

Anything marked `@Public()` is reachable without a token. Everything else requires `Bearer <token>`.

---

## 3. Directory map

```
src/
  main.ts                           entry point, context middleware + global filter
  app.module.ts                     module wiring + global AuthGuard

  core/
    BaseService.ts                  CRUD, rowversion, audit, pagination, operations
    BaseController.ts               audit trail, param extraction, pagination
    AuditTrail.entity.ts            audit_trail_tbl
    AuthGuard.ts                    Bearer verification + @Public() decorator
    BaseException.ts                exception carrying statusCode
    exception/                      one class per failure mode
    HttpExceptionFilter.ts          exception -> { code, message }
    logger.ts                       pino + pino-roll, daily rotation to ./logs
    ModelNames.ts                   table name -> display name for FK errors
    queryParams.ts                  searchParam sanitizing + page/limit parsing
    RequestContext.ts               AsyncLocalStorage store, withAuditSource
    RequestContextMiddleware.ts     opens the store per request
    responseBuilder.ts              the only response builder
    TransactionInterceptor.ts       controller-owned transaction, manager in the store
    validations.ts                  required field, date range, date parsing
    base-service.check.ts           dependency-free self-check

  constant/
    action/ServiceTransaction.ts    operation names
    status/ServiceTransaction.ts    status names
    status/InvoicePayment.ts        invoice payment status names

  config/
    DatabaseConnection.ts           TypeOrmModule.forRootAsync
    RsaManager.ts                   RSA key pair for passwords and RS256 tokens

  customer/                         simple resource reference
  paymentmethod/                    second simple resource (unique method name)
  invoicepayment/                   child of service transaction (cancel operation only)
  servicetransaction/               lifecycle resource reference
  user/                             auth: RSA password storage, RS256 token
  types/                            shared DTO shapes
  util/                             invoice + currency helpers
```

---

## 4. The base layer

### 4.1 BaseService

Every domain service extends `BaseService<T>` and calls `super(<Entity>, repository, '<Display Name>')` in its constructor.

| Method | Behaviour |
|---|---|
| `save(data, transaction?)` | Inserts with `rowversion: 1`, then writes an audit entry with action `save` |
| `update(id, data, incomingRowVersion, action?, transaction?)` | Asserts the row exists, compares `rowversion`, increments it, refreshes `updatedAt`, writes an audit entry |
| `getOneById(id, transaction?)` | Single row by primary key, `EntityNotFoundException` when absent |
| `getOne(filter, transaction?)` | Single row by equality filter |
| `delete(id, transaction?)` | Deletes; a foreign-key violation becomes `RecordIsUsedException` naming the referencing child table |
| `findAllPaginated(options, transaction?)` | Count plus page query, ordered by `createdAt` descending |
| `getOperations(id)` / `buildOperations(record)` | Which status operations are legal now |
| `getAuditTrails(recordId)` | Last 10 entries with an explanation |
| `buildAuditTrailExplanation(entry)` | Human sentence describing a change |
| `buildAuditSource(recordId)` | Provenance object for `withAuditSource` |

Hooks subclasses override:

| Hook | Purpose |
|---|---|
| `buildSearchWhereClause(searchParam, options)` | Return a TypeORM `where` object, or `undefined` for no filter |
| `buildListRelations()` | Relation names loaded by `findAllPaginated` |
| `getReadableColumnName(columnName)` | Map `customerName` to `Customer Name` in audit text |
| `buildOperations(record)` | Declare legal operations per status |

`update` accepts the action name and the transaction handle interchangeably in its fourth position, so `update(id, data, rowversion, transaction)` and `update(id, data, rowversion, 'confirm', transaction)` both work. `compareRowVersion(current, incoming)` is a standalone export for use before an operation.

`transaction` is a `EntityManager`. It is resolved, in order, from the argument, from the request store (set by `TransactionInterceptor`), then from the repository itself. A service never opens a transaction.

### 4.2 BaseController

Top-level resource controllers extend it and call `super(service)`.

| Method | Purpose |
|---|---|
| `getAuditTrails(request)` | Validates the record, then returns the last 10 entries with explanations |
| `extractRecordId(request)` | Finds the route param ending in `Id` |
| `extractPagination(request, extra?)` | Reads and sanitizes `searchParam`, parses `page` and `limit` |
| `sanitizeSearchParam(param)` | Strips `< > % ' " \` ;` |

Child-resource controllers do not extend it, because `extractRecordId` would pick the wrong parameter when a route carries both a parent and a child id.

### 4.3 Exceptions and the error filter

| Exception | HTTP |
|---|---|
| `BaseException(statusCode, message)` | as given |
| `EntityNotFoundException(entityName)` | 404 |
| `EntityAlreadyExistException(property, entityName)` | 400 |
| `FieldRequiredException(fieldName)` | 400 |
| `RecordValidationException(message)` | 400 |
| `RecordIsUsedException(childTableName)` | 400 |
| `RecordModifiedException` | 409 |
| `NoOperationFoundException(operationName)` | 400 |
| `OperationConditionUnsatisfiedException(cause)` | 400 |
| `FailedLoginException` | 401 |
| `SessionTokenNotValidException` | 401 |
| `FileUploadTypeException(allowedTypes)` | 400 |

`HttpExceptionFilter` logs every exception through pino. With a `statusCode` it replies with that status and `{ code, message }`. Without one it replies `500`.

Because every failure is an exception, controllers carry no `try/catch`.

### 4.4 Response envelope

`src/core/responseBuilder.ts` builds every response:

```
{ code: 200, message: 'OK', data: <body> }
```

`ok`, `okWithBody`, `createdWithBody`, `okWithPagination`, `badRequest`, `internalServerError`, `withStatusCode`.

`okWithPagination` keeps `data` an array and adds a sibling `pagination`, so existing clients keep reading `response.data.data`.

`src/core/responseBuilder.ts` is the only response builder.

### 4.5 Service depth rule

A domain service calls another domain service at most one level deep, and only `ServiceTransactionService` is allowed to. Everything it injects is a leaf:

```
ServiceTransactionService  ->  CustomerService              (leaf)
                           ->  ServiceTransactionDtlService (leaf)
```

Everything else is a leaf. If a feature seems to need a second hop, that hop moves to the controller, which may call as many services as it needs.

The only other cross-service call is `BaseService` writing to `AuditTrail`, which is framework infrastructure rather than a domain service.

### 4.6 Concurrency

`rowversion` is the optimistic lock. It is `1` on insert, incremented on every update, and compared before every write. A stale client gets `409 Record has been modified by another user`.

---

## 5. Audit trail

Table `audit_trail_tbl`. Append-only. Written automatically by `BaseService.save` and `BaseService.update`; domain code never writes to it directly.

Columns: `model`, `service_name`, `package_name`, `record_id`, `action`, `old_record`, `new_record` (JSON text), `user_id`, `username`, plus five provenance columns.

Provenance has two layers:

1. **Request origin** — `RequestContextMiddleware` records `source_url` (`request.originalUrl`) and `source_menu_url` (the `X-Menu-Url` header) on every entry.
2. **Originating record** — `withAuditSource(source, callback)` from `src/core/RequestContext` attaches `source_id`, `source_service_name` and `source_package_name`. It runs in a fresh `AsyncLocalStorage` store, so the scope unwinds on its own and survives inside a transaction.

Example from `ServiceTransactionService.create`: the detail insert loop is wrapped in `withAuditSource`, so each detail audit entry says the change came from that transaction id. The header write happens outside the scope, so the header entry carries no source.

### Reading the audit trail

`GET /<resource>/:id/audit-trail` returns the last 10 entries, each with an `explanation`.

| Action | Explanation |
|---|---|
| `save` | empty |
| anything else | `Username <username> do <action>, <Column> changed from <old> to <new>, ...` |

`id`, `rowversion`, `createdAt` and `updatedAt` are excluded from the diff. Improve wording only via `getReadableColumnName`.

---

## 6. Pagination

Every list endpoint is paginated.

- Input: `PaginationOptions = { page?, limit?, searchParam?, ...extra }`, defaults `1` and `10`.
- Output: `PaginatedResult<T> = { data: T[], pagination: { page, limit, total, totalPages } }`.
- Implementation: `findAllPaginated`, ordered by `createdAt` descending.
- Response: `okWithPagination(result.pagination, result.data)`.

A service may override `buildListRelations` to load relations for the page, but it never enriches rows by calling another domain service. When enrichment needs a second service, the controller performs it.

---

## 7. Routing

Every controller is authenticated unless its handler carries `@Public()`. Routes are declared on the controller with `@Controller('<prefix>')`.

| Prefix | Controller | Public handlers |
|---|---|---|
| `/login` | `UserController` | `POST /login` |
| `/user` | `UserController` | `POST /user`, `POST /user/authenticate` |
| `/session` | `UserController` | `POST /session/verify` |
| `/customer` | `CustomerController` | — |
| `/payment-method` | `PaymentMethodController` | — |
| `/invoice-payment` | `InvoicePaymentController` | — |
| `/service-transaction` | `ServiceTransactionController` | — |

Service transaction children live on the same controller because the parent is identified by code, not id:

```
GET    /service-transaction                        paginated list
POST   /service-transaction                        create with header + details
GET    /service-transaction/:transactionCode       one transaction with details
PUT    /service-transaction/:transactionCode       edit header + details (CREATED only)
GET    /service-transaction/:transactionCode/operation       legal operations now
POST   /service-transaction/:transactionCode/operation       perform an operation (JSON or multipart)
GET    /service-transaction/:transactionCode/audit-trail     audit trail
GET    /service-transaction/:transactionCode/invoice-payment the open GENERATED invoice
GET    /service-transaction/:transactionCode/invoice-payments every invoice, dateGenerated ASC
GET    /service-transaction/:transactionCode/invoice/plain   plain-text invoice
```

Invoice payments are addressed by `invoice_code`, not id. They are created only by the parent's operations and expose a single `cancel` operation while `GENERATED`:

```
GET    /invoice-payment                        paginated list
GET    /invoice-payment/:invoiceCode           one invoice payment
GET    /invoice-payment/:invoiceCode/audit-trail
GET    /invoice-payment/:invoiceCode/operation legal operations now
POST   /invoice-payment/:invoiceCode/operation cancel only (GENERATED)
```

Customer:

```
GET    /customer                       paginated list
GET    /customer/:customerId           one customer
GET    /customer/:customerId/audit-trail
POST   /customer
PUT    /customer/:customerId           requires rowversion
DELETE /customer/:customerId
```

---

## 8. The references

### 8.1 Customer — copy this for a simple resource

```
customer/model/Customer.entity.ts        table + columns + rowversion
customer/model/CustomerDto.ts            request body -> entity
customer/CustomerService.ts              getAll, buildSearchWhereClause, create, update,
                                         duplicate check, getReadableColumnName
customer/CustomerController.ts           CRUD handlers + validation + audit trail route
customer/customer.module.ts              TypeOrmModule.forFeature + wiring
```

Teaches: entity conventions, base service delegation, base controller inheritance, search override, pagination, audit trail exposure, response envelopes, exception usage. `paymentmethod` is the same shape with a unique name check and a RESTRICT FK from invoice payments.

### 8.1b InvoicePayment - copy this for a code-addressed child

```
constant/action/InvoicePayment.ts         operation names (cancel)
constant/status/InvoicePayment.ts         GENERATED, PAID, CANCELLED (+ reserved CREATED)
invoicepayment/model/InvoicePayment.entity.ts   transaction FK, payment method FK, mediumblob proof
invoicepayment/InvoicePaymentService.ts   getAllByTransactionId, getGeneratedByTransactionId,
                                          getOperationsByCode, operation, create, settle,
                                          cancelByTransactionId, markCancelled
invoicepayment/buildInvoicePayment.ts     shared snake_case response mapper
invoicepayment/InvoicePaymentController.ts      list / detail / audit trail / operation
invoicepayment/invoicePayment.module.ts   typeorm feature only
```

Teaches: a child resource addressed by its own code, no create/update/delete endpoints, rows created by the parent's operation, a local `cancel` operation that keeps the lifecycle in the child, and one shared mapper used by both controllers so list and detail responses stay identical.

### 8.2 ServiceTransaction — copy this for a resource with a lifecycle

```
constant/status/ServiceTransaction.ts     status names
constant/action/ServiceTransaction.ts     operation names
servicetransaction/model/*.entity.ts      header, details, detail photos
servicetransaction/ServiceTransactionService.ts     status flow, operations, cross-service side effects,
                                                    audit sources
servicetransaction/ServiceTransactionController.ts  transaction boundary for multi-row writes
servicetransaction/serviceTransaction.module.ts     dependency wiring
```

Teaches: status constants split into `constant/status/` and `constant/action/`, the `Operation` map, `buildOperations`, `operation()` dispatch with `compareRowVersion`, per-operation methods that re-check status, calling `super.update` with an operation action name, controller-owned transactions, and `withAuditSource`.

Flow: `CREATED` -> `WAITING_FOR_PAYMENT` -> `PAID`, or `CANCELLED` from either open status. Operations: `generateInvoice` (CREATED), `pay` and `regenerateInvoice` (WAITING_FOR_PAYMENT), `cancel` (either open status). `PAID` and `CANCELLED` expose nothing. `buildOperations` is async because `pay` is filtered out while `WAITING_FOR_PAYMENT` has no `GENERATED` invoice left.

`generateInvoice` requires `paymentMethodId`, creates an `InvoicePayment` with status `GENERATED` inside `withAuditSource`, and moves the transaction to `WAITING_FOR_PAYMENT`. `regenerateInvoice` takes the same payload while `WAITING_FOR_PAYMENT`, cancels the current `GENERATED` invoice, then creates a new one. `pay` settles that invoice — payment amount defaults to `totalPayment`, falling back to the sum of detail prices when NULL, and a supplied amount must equal it — then flips both rows to `PAID`. `cancel` from `WAITING_FOR_PAYMENT` cascades to the `GENERATED` invoice payment.

`InvoicePaymentService` owns `getAllByTransactionId` (ordered `dateGenerated ASC`, then `id ASC`), `hasGeneratedInvoice`/`getGeneratedByTransactionId`, `getOperationsByCode`/`operation` for the child's own `cancel` while `GENERATED`, plus the shared `buildInvoicePayment` mapper that flattens the row into snake_case with `payment_method_name`, `account_number`, `account_holder_name`, `transaction_code` and `total_payment`. The child's controller exposes only list, detail, audit trail and that operation route.
---

## 9. Transactions

`TransactionInterceptor` opens the transaction and stores its `EntityManager` in the request store. It is bound on the controller:

```ts
@Post()
@UseInterceptors(TransactionInterceptor)
async create(...) {}
```

Every write that runs during that request resolves the same manager from the store, so the service signature stays clean and no handle has to be threaded by hand. A service can still accept an explicit `transaction?: EntityManager` as its last parameter, which takes precedence.

Nest interceptors do not run on service methods. Binding them on a service silently does nothing, and that is why the interceptor lives on controllers.

---

## 10. Conventions at a glance

| Area | Rule |
|---|---|
| Entities | PascalCase properties, snake_case columns, `*_tbl` tables, always `id`/`rowversion`/`createdAt`/`updatedAt` |
| Services | extend `BaseService`, complete `update` the base way, accept `transaction?: EntityManager` last on every write |
| Controllers | extend `BaseController` for top-level resources, none for children |
| Writes | always through `save`/`update`, never a raw repository write on domain tables |
| Transactions | opened by `TransactionInterceptor` on the controller |
| Errors | throw a domain exception, never `try/catch` |
| Lists | always through `findAllPaginated`, always returned through `okWithPagination` |
| Audit | automatic, improved only via `getReadableColumnName` and `withAuditSource` |
| Responses | always through `responseBuilder` |
| Comments | none |
| Classes | only controllers and services; everything else is functional |

---

## 11. Adding a new resource

1. Create the entity in `<module>/model/` with `rowversion`, `createdAt`, `updatedAt`.
2. Create the DTO that maps the request body onto the entity.
3. Create the service extending `BaseService`, override `buildSearchWhereClause` and `getReadableColumnName`.
4. Create the controller extending `BaseController`, add the `audit-trail` route, bind `TransactionInterceptor` when several rows change.
5. Register the entity with `TypeOrmModule.forFeature` and add the module to `app.module.ts`.
6. Add `@Public()` only to handlers that must skip auth.
7. Register the table name in `src/core/ModelNames.ts` when foreign keys can reference it.
8. Run `npm run typecheck` and `npm run check`.

`.opencode/skills/esms-core/SKILL.md` contains the copy-ready templates and the reasoning behind each rule.
