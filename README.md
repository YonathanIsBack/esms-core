# ESMS Core

Backend of the Electronic Service Management System. NestJS 11 on Express 5, TypeORM over MySQL.

The base layer in `src/core/` is the reusable part: optimistic concurrency (`rowversion`), automatic audit trail, pagination, JWT auth, pino logging, exception mapping and a single response builder. Domain modules are built on top of it.

| Module | Reference for |
|---|---|
| `customer` | simple resource: CRUD, search, audit trail |
| `servicetransaction` | lifecycle resource: status flow, operations, header + child rows, audit provenance |
| `user` | auth: RSA password storage, RS256 tokens |

## Setup

```bash
cp .env.example .env    # fill DATABASE_* and SERVER_PORT
npm install
```

`.env` keys: `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_NAME`, `DATABASE_LOGGING`, `LOG_LEVEL`, `SERVER_PORT`.

## Scripts

```bash
npm run start:dev    # watch mode
npm run start:prod   # node dist/main
npm run build        # nest build
npm run typecheck    # node node_modules/typescript/bin/tsc --noEmit
npm run check        # base-layer self-check, no database needed
npm run format       # prettier
npm run lint         # eslint --fix
```

`npx` is blocked on some Windows setups; the scripts above call the local binaries directly.

## Production

```bash
npm run build
pm2 start ecosystem.config.js
pm2 save
```

Logs rotate daily into `./logs` through pino + pino-roll. PM2 writes into `./pm2`.

## Layout

```
src/core/            base layer: BaseService, BaseController, AuditTrail, AuthGuard,
                     exceptions, HttpExceptionFilter, RequestContext, responseBuilder,
                     TransactionInterceptor, logger, validations
src/constant/        status and action names per lifecycle resource
src/config/          TypeORM connection, RSA key manager
src/customer/        simple resource reference
src/servicetransaction/  lifecycle resource reference
src/user/            auth
database/            schema (create-table.sql)
```

Full guide: `docs/ARCHITECTURE.md`. Agent guide: `.opencode/skills/esms-core/SKILL.md`.

## Endpoints

Authenticated unless marked public.

```
POST   /login                                     public
POST   /user                                      public
POST   /user/authenticate                         public
POST   /session/verify                            public
GET    /user                                      paginated
GET    /user/:userId
GET    /user/:userId/audit-trail
PUT    /user/:userId
DELETE /user/:userId

GET    /customer                                  paginated
GET    /customer/:customerId
GET    /customer/:customerId/audit-trail
POST   /customer
PUT    /customer/:customerId
DELETE /customer/:customerId

GET    /payment-method                            paginated
POST   /payment-method
GET    /payment-method/:paymentMethodId
PUT    /payment-method/:paymentMethodId
DELETE /payment-method/:paymentMethodId
GET    /payment-method/:paymentMethodId/audit-trail

GET    /invoice-payment                           paginated
GET    /invoice-payment/:invoiceCode
GET    /invoice-payment/:invoiceCode/audit-trail
GET    /invoice-payment/:invoiceCode/operation
POST   /invoice-payment/:invoiceCode/operation     cancel only (GENERATED)

GET    /service-transaction                       paginated
POST   /service-transaction
GET    /service-transaction/:transactionCode
PUT    /service-transaction/:transactionCode       CREATED only, replaces details
GET    /service-transaction/:transactionCode/invoice-payment
GET    /service-transaction/:transactionCode/invoice-payments
GET    /service-transaction/:transactionCode/operation
POST   /service-transaction/:transactionCode/operation
GET    /service-transaction/:transactionCode/audit-trail
GET    /service-transaction/:transactionCode/invoice/plain
```
