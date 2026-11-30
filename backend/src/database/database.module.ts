import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { User } from '../auth/entities/user.entity';
import { Fare } from '../fares/entities/fare.entity';
import { Route } from '../routes/entities/route.entity';
import { RouteStop } from '../routes/entities/route-stop.entity';
import { Schedule } from '../schedules/entities/schedule.entity';
import { Stop } from '../stops/entities/stop.entity';
import { Vehicle } from '../transport/entities/vehicle.entity';
import { SeedService } from './seed.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Stop,
      Route,
      RouteStop,
      Fare,
      Vehicle,
      Schedule,
    ]),
  ],
  providers: [SeedService],
})
export class DatabaseModule {}
