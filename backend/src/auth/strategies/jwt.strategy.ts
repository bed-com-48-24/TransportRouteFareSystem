
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';

function getJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET');
  if (!secret) {
    throw new Error(
      'JWT_SECRET is not set. Add it to your environment (Dokploy Environment tab) and redeploy.',
    );
  }
  return secret;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private authService: AuthService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(config),
      passReqToCallback: true,
    });
  }

  async validate(req: any, payload: any) {
    // Only access tokens may authenticate protected endpoints.
    if (payload.tokenType !== 'access') {
      throw new UnauthorizedException('Access token required');
    }

    const token = ExtractJwt.fromAuthHeaderAsBearerToken()(req);

    if (token && await this.authService.isBlacklisted(token)) {
      throw new UnauthorizedException('Token is blacklisted (logged out)');
    }

    return {
      userId: payload.sub,
      email: payload.email,
      role: payload.role,
      branchId: payload.branchId,
    };
  }
}
