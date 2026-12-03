import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import DatabaseConnection from './config/DatabaseConnection';
import { AuthGuard } from './core/AuthGuard';
import { CustomerModule } from './customer/customer.module';
import { ServiceTransactionModule } from './servicetransaction/serviceTransaction.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseConnection,
    CustomerModule,
    ServiceTransactionModule,
    UserModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
