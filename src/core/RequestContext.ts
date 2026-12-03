import { AsyncLocalStorage } from 'node:async_hooks';
import { EntityManager } from 'typeorm';

export type AuditSource = {
  id: number;
  serviceName: string;
  packageName: string;
};

export type RequestStore = {
  userId: number | null;
  username: string | null;
  url: string | null;
  menuUrl: string | null;
  source: AuditSource | null;
  entityManager: EntityManager | null;
};

export const requestContext = new AsyncLocalStorage<RequestStore>();

export function createRequestStore(
  overrides: Partial<RequestStore> = {},
): RequestStore {
  return {
    userId: null,
    username: null,
    url: null,
    menuUrl: null,
    source: null,
    entityManager: null,
    ...overrides,
  };
}

export function getRequestStore(): RequestStore {
  return requestContext.getStore() ?? createRequestStore();
}

export function withAuditSource<TResult>(
  source: AuditSource,
  callback: () => TResult,
): TResult {
  return requestContext.run({ ...getRequestStore(), source }, callback);
}

export function currentEntityManager(): EntityManager | null {
  return getRequestStore().entityManager;
}
