import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as jwt from 'jsonwebtoken';
import { EntityManager, Like, Repository } from 'typeorm';
import {
  BaseService,
  PaginatedResult,
  PaginationOptions,
} from 'src/core/BaseService';
import { EntityAlreadyExistException } from 'src/core/exception/EntityAlreadyExistException';
import { FailedLoginException } from 'src/core/exception/FailedLoginException';
import { RecordValidationException } from 'src/core/exception/RecordValidationException';
import { SessionTokenNotValidException } from 'src/core/exception/SessionTokenNotValidException';
import RsaManager from 'src/config/RsaManager';
import { PublicUser, User } from './model/User.entity';
import { UserDto } from './model/UserDto';

const USERNAME_MAX_LENGTH = 25;
const TOKEN_LIFETIME = '24h';

export type LoginResult = {
  username: string;
  jwtToken: string;
  validUntil: string;
};

@Injectable()
export class UserService extends BaseService<User> {
  constructor(@InjectRepository(User) repository: Repository<User>) {
    super(User, repository, 'User');
  }

  async getAll(
    options: PaginationOptions = {},
    transaction?: EntityManager,
  ): Promise<PaginatedResult<PublicUser>> {
    const result = await this.findAllPaginated(options, transaction);

    return {
      data: result.data.map((user) => this.toPublicUser(user)),
      pagination: result.pagination,
    };
  }

  async getPublicUserById(id: number): Promise<PublicUser> {
    return this.toPublicUser(await this.getOneById(id));
  }

  protected override buildSearchWhereClause(
    searchParam: string | undefined,
  ): Record<string, unknown> | undefined {
    if (searchParam == null || searchParam === '') {
      return undefined;
    }

    return { username: Like(`%${searchParam}%`) };
  }

  async create(
    userDto: UserDto,
    transaction?: EntityManager,
  ): Promise<PublicUser> {
    await this.validateUserRegistrationRequest(userDto, transaction);

    const user = userDto.createUser();
    user.password = RsaManager.encrypt(user.password);

    return this.toPublicUser(await this.save(user, transaction));
  }

  async updateUser(
    id: number,
    userDto: UserDto,
    rowversion: number,
    transaction?: EntityManager,
  ): Promise<PublicUser> {
    await this.assertUsernameUnique(userDto.username, transaction, id);
    await this.assertEmailUnique(userDto.email, transaction, id);

    const user: User = userDto.createUser();
    user.password = RsaManager.encrypt(user.password);

    return this.toPublicUser(
      await super.update(id, user, rowversion, 'update', transaction),
    );
  }

  async delete(id: number, transaction?: EntityManager): Promise<void> {
    await super.delete(id, transaction);
  }

  async login(username: string, password: string): Promise<LoginResult> {
    const user = await this.getRepository().findOneBy({ username });

    if (user == null) {
      throw new FailedLoginException();
    }

    if (this.resolveStoredPassword(user.password) !== password) {
      throw new FailedLoginException();
    }

    const token = jwt.sign(
      { username: user.username, userId: user.id },
      RsaManager.getPrivateKey(),
      { algorithm: 'RS256', expiresIn: TOKEN_LIFETIME },
    );
    const decoded = jwt.decode(token) as { exp: number };

    return {
      username: user.username,
      jwtToken: token,
      validUntil: new Date(decoded.exp * 1000).toISOString(),
    };
  }

  verifyToken(token: string): { valid: boolean } {
    try {
      jwt.verify(token, RsaManager.getPublicKey(), { algorithms: ['RS256'] });
    } catch {
      throw new SessionTokenNotValidException();
    }

    return { valid: true };
  }

  protected override getReadableColumnName(columnName: string): string {
    const columnMapping: Record<string, string> = {
      username: 'Username',
      password: 'Password',
      email: 'Email',
    };

    return columnMapping[columnName] ?? columnName;
  }

  private toPublicUser(user: User): PublicUser {
    const publicUser = { ...user };
    delete publicUser.password;

    return publicUser;
  }

  private resolveStoredPassword(storedPassword: string): string {
    try {
      return RsaManager.decrypt(storedPassword);
    } catch {
      return storedPassword;
    }
  }

  private async validateUserRegistrationRequest(
    userDto: UserDto,
    transaction?: EntityManager,
  ): Promise<void> {
    if (userDto.username.length > USERNAME_MAX_LENGTH) {
      throw new RecordValidationException(
        `username must not exceed ${USERNAME_MAX_LENGTH} characters`,
      );
    }

    await this.assertUsernameUnique(userDto.username, transaction);
    await this.assertEmailUnique(userDto.email, transaction);
  }

  private async assertUsernameUnique(
    username: string,
    transaction?: EntityManager,
    excludedUserId?: number,
  ): Promise<void> {
    const existingUser = await this.getRepository(transaction).findOne({
      where: { username },
    });

    if (existingUser != null && existingUser.id !== excludedUserId) {
      throw new EntityAlreadyExistException('username', 'User');
    }
  }

  private async assertEmailUnique(
    email: string,
    transaction?: EntityManager,
    excludedUserId?: number,
  ): Promise<void> {
    const existingUser = await this.getRepository(transaction).findOne({
      where: { email },
    });

    if (existingUser != null && existingUser.id !== excludedUserId) {
      throw new EntityAlreadyExistException('email', 'User');
    }
  }
}
