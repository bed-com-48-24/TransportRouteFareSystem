
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RequestRoleDto } from './dto/request-role.dto';
import { RequestType } from './entities/role-request.entity';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { AdminGuard } from './guards/admin.guard';

@ApiTags('Auth')
@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('register-admin')
  registerAdmin(@Body() dto: RegisterDto) {
    return this.auth.registerAdmin(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Post('logout')
  logout(@Req() req: any) {
    const authorization = req.headers.authorization || '';

    const token = authorization.startsWith('Bearer ')
      ? authorization.slice(7)
      : '';

    return this.auth.logout(req.user.userId, token);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() req: any) {
    return this.auth.me(req.user.userId);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Post('request-admin')
  requestAdmin(@Req() req: any, @Body() dto: RequestRoleDto) {
    return this.auth.requestRole(req.user.userId, RequestType.ADMIN, dto);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @Post('request-driver')
  requestDriver(@Req() req: any, @Body() dto: RequestRoleDto) {
    return this.auth.requestRole(req.user.userId, RequestType.DRIVER, dto);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @Get('requests')
  listRequests(@Query('type') type?: string) {
    const requestedType =
      type === 'admin'
        ? RequestType.ADMIN
        : type === 'driver'
          ? RequestType.DRIVER
          : undefined;
    return this.auth.listRoleRequests(requestedType);
  }

  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @Post('requests/:id/approve')
  approveRequest(@Param('id', ParseIntPipe) id: number) {
    return this.auth.approveRoleRequest(id);
  }
}
