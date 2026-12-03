import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { BaseController } from 'src/core/BaseController';
import { Public } from 'src/core/AuthGuard';
import { SessionTokenNotValidException } from 'src/core/exception/SessionTokenNotValidException';
import { validateRequiredField } from 'src/core/validations';
import {
  createdWithBody,
  ok,
  okWithBody,
  okWithPagination,
} from 'src/core/responseBuilder';
import { UserService } from './UserService';
import { UserDto } from './model/UserDto';

const BEARER_PREFIX = 'Bearer ';

@Controller()
export class UserController extends BaseController {
  constructor(private readonly userService: UserService) {
    super(userService);
  }

  @Public()
  @Post('session/verify')
  verifySession(
    @Headers('authorization') authorization: string | undefined,
  ): Promise<unknown> {
    if (authorization == null || !authorization.startsWith(BEARER_PREFIX)) {
      throw new SessionTokenNotValidException();
    }

    return Promise.resolve(
      okWithBody(
        this.userService.verifyToken(authorization.slice(BEARER_PREFIX.length)),
      ),
    );
  }

  @Public()
  @Post('login')
  async login(
    @Body() body: { username: string; password: string },
  ): Promise<unknown> {
    return okWithBody(
      await this.userService.login(body.username, body.password),
    );
  }

  @Get('user')
  async getAll(@Req() request: Request): Promise<unknown> {
    const result = await this.userService.getAll(
      this.extractPagination(request),
    );

    return okWithPagination(result.pagination, result.data);
  }

  @Get('user/:userId')
  async getOne(@Param('userId') userId: number): Promise<unknown> {
    return okWithBody(await this.userService.getPublicUserById(userId));
  }

  @Get('user/:userId/audit-trail')
  async getAuditTrail(@Req() request: Request): Promise<unknown> {
    return okWithBody(await this.getAuditTrails(request));
  }

  @Public()
  @Post('user')
  async create(@Body() userDto: UserDto): Promise<unknown> {
    validateRequiredField('Username', userDto.username);
    validateRequiredField('Password', userDto.password);
    validateRequiredField('Email', userDto.email);

    return createdWithBody(await this.userService.create(new UserDto(userDto)));
  }

  @Put('user/:userId')
  async update(
    @Body() userDto: UserDto,
    @Body('rowversion') rowversion: number,
    @Param('userId') userId: number,
  ): Promise<unknown> {
    validateRequiredField('Username', userDto.username);
    validateRequiredField('Email', userDto.email);

    return okWithBody(
      await this.userService.updateUser(
        userId,
        new UserDto(userDto),
        rowversion,
      ),
    );
  }

  @Delete('user/:userId')
  async delete(@Param('userId') userId: number): Promise<unknown> {
    await this.userService.delete(userId);

    return ok();
  }

  @Public()
  @Post('user/authenticate')
  async authenticate(
    @Body() body: { username: string; password: string },
  ): Promise<unknown> {
    return okWithBody(
      await this.userService.login(body.username, body.password),
    );
  }
}
