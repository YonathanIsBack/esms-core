import { User } from './User.entity';

type UserRequestBody = {
  username?: string;
  password?: string;
  email?: string;
  rowversion?: number;
};

export class UserDto {
  username: string;
  password: string;
  email: string;
  rowversion: number;

  constructor(body: UserRequestBody) {
    this.username = body.username ?? '';
    this.password = body.password ?? '';
    this.email = body.email ?? '';
    this.rowversion = body.rowversion ?? 0;
  }

  createUser(): User {
    const user: User = new User();
    user.username = this.username;
    user.password = this.password;
    user.email = this.email;

    return user;
  }
}
