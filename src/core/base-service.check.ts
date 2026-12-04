import assert from 'node:assert';
import { AuditTrail } from './AuditTrail.entity';
import { BaseService, compareRowVersion } from './BaseService';
import { sanitizeSearchParam, extractPaginationFromQuery } from './queryParams';

class FakeService extends BaseService<any> {
  constructor() {
    super(
      { metadata: { tableName: 'fake_tbl' } } as never,
      { metadata: { tableName: 'fake_tbl' } } as never,
      'Fake',
    );
  }

  explain(auditTrail: AuditTrail): string {
    return this.buildAuditTrailExplanation(auditTrail);
  }

  readable(columnName: string): string {
    return this.getReadableColumnName(columnName);
  }

  source(recordId: number) {
    return this.buildAuditSource(recordId);
  }
}

class DeleteService extends BaseService<any> {
  constructor(deleteError: unknown) {
    const repository = {
      manager: undefined,
      metadata: { tableName: 'customer_tbl' },
      delete: () => {
        throw deleteError;
      },
    };

    super({ metadata: { tableName: 'customer_tbl' } } as never, repository as never, 'Customer');
  }
}

const service = new FakeService();

assert.doesNotThrow(() => compareRowVersion(3, 3));
assert.throws(() => compareRowVersion(3, 4), /modified by another user/);
assert.throws(() => compareRowVersion(null, 1), /modified by another user/);

assert.strictEqual(
  service.explain({
    action: 'save',
  } as AuditTrail),
  '',
);

const explanation = service.explain({
  action: 'update',
  username: 'admin',
  oldRecord: JSON.stringify({ id: 1, customerName: 'a', rowversion: 1 }),
  newRecord: JSON.stringify({ id: 1, customerName: 'b', rowversion: 2 }),
} as AuditTrail);

assert.match(explanation, /Username admin do update/);
assert.match(explanation, /changed from a to b/);
assert.ok(explanation.includes('rowversion') === false);

assert.strictEqual(service.source(7).id, 7);
assert.strictEqual(service.readable('unknownColumn'), 'unknownColumn');

assert.strictEqual(sanitizeSearchParam(undefined), undefined);
assert.strictEqual(sanitizeSearchParam('  a%b<c>d  '), 'abcd');

const pagination = extractPaginationFromQuery({ page: '2', limit: '5' });
assert.deepStrictEqual(pagination.page, 2);
assert.deepStrictEqual(pagination.limit, 5);
assert.deepStrictEqual(extractPaginationFromQuery({ page: '-1' }).page, 1);
assert.deepStrictEqual(extractPaginationFromQuery({ limit: 'abc' }).limit, 10);

const foreignKeyMessage =
  'Cannot delete or update a parent row: a foreign key constraint fails (`esms`.`service_transaction_tbl`, CONSTRAINT `service_transaction_tbl_FK` FOREIGN KEY (`customer_id`) REFERENCES `customer_tbl` (`id`))';
const foreignKeyError = Object.assign(new Error(foreignKeyMessage), {
  name: 'QueryFailedError',
  code: 'ER_ROW_IS_REFERENCED_2',
  errno: 1451,
  driverError: {
    code: 'ER_ROW_IS_REFERENCED_2',
    errno: 1451,
    sqlMessage: foreignKeyMessage,
  },
});

async function runDeleteChecks(): Promise<void> {
  await assert.rejects(
    new DeleteService(foreignKeyError).delete(1),
    (error: Error) =>
      error.message ===
      'Record is still used by Service Transaction and cannot be deleted',
  );

  await assert.rejects(
    new DeleteService({ driverError: { code: 'ER_ROW_IS_REFERENCED_2' } }).delete(1),
    (error: Error) =>
      error.message.startsWith('Record is still used by'),
  );

  await assert.rejects(new DeleteService({ code: 'ER_DUP_ENTRY' }).delete(1), {
    code: 'ER_DUP_ENTRY',
  });
}

runDeleteChecks().then(() => {
  console.log('core self-check passed');
});
