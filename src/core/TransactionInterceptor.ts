import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, catchError, concatMap, finalize, from, map } from 'rxjs';
import { DataSource } from 'typeorm';
import { getRequestStore } from './RequestContext';

@Injectable()
export class TransactionInterceptor
  implements NestInterceptor<unknown, unknown>
{
  constructor(private readonly dataSource: DataSource) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Promise<Observable<unknown>> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    getRequestStore().entityManager = queryRunner.manager;

    return next.handle().pipe(
      concatMap((data: unknown) =>
        from(queryRunner.commitTransaction()).pipe(map(() => data)),
      ),
      catchError((error: unknown) =>
        from(queryRunner.rollbackTransaction()).pipe(
          map(() => {
            throw error;
          }),
        ),
      ),
      finalize(() => {
        getRequestStore().entityManager = null;
        void queryRunner.release();
      }),
    );
  }
}
