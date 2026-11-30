import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';

import { User, UserRole } from '../auth/entities/user.entity';
import { Fare } from '../fares/entities/fare.entity';
import { Route } from '../routes/entities/route.entity';
import { RouteStop } from '../routes/entities/route-stop.entity';
import { Schedule } from '../schedules/entities/schedule.entity';
import { Stop } from '../stops/entities/stop.entity';
import { Vehicle } from '../transport/entities/vehicle.entity';

type UserSeed = {
  email: string;
  password: string;
  fullName: string;
  phoneNumber: string;
  role: UserRole;
  licenseId?: string;
};

type StopSeed = {
  name: string;
  latitude: number;
  longitude: number;
  description: string;
};

type FareSeed = {
  from: string;
  to: string;
  amount: number;
};

type ScheduleSeed = {
  vehiclePlate: string;
  departureStop: string;
  departureTime: string;
  arrivalAt: string;
  fare: number;
};

type VehicleSeed = {
  plateNumber: string;
  vehicleType: string;
  capacity: number;
  description: string;
  driverEmail?: string;
};

type RouteSeed = {
  name: string;
  stops: string[];
  companyName: string;
  pickupLocation: string;
  featured: boolean;
  distance: number;
  fares: FareSeed[];
  schedules: ScheduleSeed[];
};

const DEMO_USERS: UserSeed[] = [
  {
    email: 'admin@yendaroute.test',
    password: 'Admin@123',
    fullName: 'Demo Administrator',
    phoneNumber: '+265 990 000 001',
    role: UserRole.ADMIN,
  },
  {
    email: 'passenger@yendaroute.test',
    password: 'Passenger@123',
    fullName: 'Demo Passenger',
    phoneNumber: '+265 990 000 002',
    role: UserRole.PASSENGER,
  },
  {
    email: 'driver@yendaroute.test',
    password: 'Driver@123',
    fullName: 'Demo Driver',
    phoneNumber: '+265 990 000 003',
    role: UserRole.DRIVER,
    licenseId: 'DL-MW-000123',
  },
];

const DEMO_STOPS: StopSeed[] = [
  {
    name: 'Blantyre Bus Depot',
    latitude: -15.7989,
    longitude: 35.008,
    description: 'Main Blantyre departure terminal',
  },
  {
    name: 'Chichiri Shopping Centre',
    latitude: -15.7853,
    longitude: 35.0176,
    description: 'Chichiri city pickup point',
  },
  {
    name: 'Limbe Bus Station',
    latitude: -15.786,
    longitude: 35.039,
    description: 'Limbe town bus station',
  },
  {
    name: 'Limbe Market',
    latitude: -15.789,
    longitude: 35.041,
    description: 'Limbe market drop-off point',
  },
  {
    name: 'Zomba Bus Depot',
    latitude: -15.384,
    longitude: 35.32,
    description: 'Zomba central bus terminal',
  },
  {
    name: 'Lilongwe City Centre',
    latitude: -13.9626,
    longitude: 33.7741,
    description: 'Lilongwe city centre terminal',
  },
  {
    name: 'Mzuzu Bus Depot',
    latitude: -11.4417,
    longitude: 34.0246,
    description: 'Mzuzu main bus terminal',
  },
];

const DEMO_VEHICLES: VehicleSeed[] = [
  {
    plateNumber: 'SB-101',
    vehicleType: 'Coaster',
    capacity: 14,
    description: 'Blantyre to Limbe morning service',
    driverEmail: 'driver@yendaroute.test',
  },
  {
    plateNumber: 'SB-102',
    vehicleType: 'Coaster',
    capacity: 14,
    description: 'Blantyre to Limbe afternoon service',
  },
  {
    plateNumber: 'SB-103',
    vehicleType: 'Bus',
    capacity: 28,
    description: 'Blantyre to Zomba morning service',
  },
  {
    plateNumber: 'SB-104',
    vehicleType: 'Bus',
    capacity: 28,
    description: 'Blantyre to Zomba afternoon service',
  },
  {
    plateNumber: 'SB-105',
    vehicleType: 'Bus',
    capacity: 32,
    description: 'Lilongwe to Mzuzu morning service',
  },
  {
    plateNumber: 'SB-106',
    vehicleType: 'Bus',
    capacity: 32,
    description: 'Lilongwe to Mzuzu afternoon service',
  },
];

const DEMO_ROUTES: RouteSeed[] = [
  {
    name: 'Blantyre → Limbe',
    stops: [
      'Blantyre Bus Depot',
      'Chichiri Shopping Centre',
      'Limbe Bus Station',
      'Limbe Market',
    ],
    companyName: 'YendaRoute Demo',
    pickupLocation: 'Blantyre Bus Depot',
    featured: true,
    distance: 13.5,
    fares: [
      { from: 'Blantyre Bus Depot', to: 'Chichiri Shopping Centre', amount: 600 },
      { from: 'Chichiri Shopping Centre', to: 'Limbe Bus Station', amount: 900 },
      { from: 'Limbe Bus Station', to: 'Limbe Market', amount: 500 },
      { from: 'Blantyre Bus Depot', to: 'Limbe Bus Station', amount: 1500 },
      { from: 'Blantyre Bus Depot', to: 'Limbe Market', amount: 2000 },
      { from: 'Chichiri Shopping Centre', to: 'Limbe Market', amount: 1400 },
    ],
    schedules: [
      {
        vehiclePlate: 'SB-101',
        departureStop: 'Blantyre Bus Depot',
        departureTime: '08:00',
        arrivalAt: '08:45',
        fare: 1500,
      },
      {
        vehiclePlate: 'SB-102',
        departureStop: 'Blantyre Bus Depot',
        departureTime: '14:00',
        arrivalAt: '14:45',
        fare: 1500,
      },
    ],
  },
  {
    name: 'Blantyre → Zomba',
    stops: ['Blantyre Bus Depot', 'Chichiri Shopping Centre', 'Zomba Bus Depot'],
    companyName: 'YendaRoute Demo',
    pickupLocation: 'Blantyre Bus Depot',
    featured: true,
    distance: 65,
    fares: [
      { from: 'Blantyre Bus Depot', to: 'Chichiri Shopping Centre', amount: 600 },
      { from: 'Chichiri Shopping Centre', to: 'Zomba Bus Depot', amount: 1900 },
      { from: 'Blantyre Bus Depot', to: 'Zomba Bus Depot', amount: 2500 },
    ],
    schedules: [
      {
        vehiclePlate: 'SB-103',
        departureStop: 'Blantyre Bus Depot',
        departureTime: '07:30',
        arrivalAt: '09:00',
        fare: 2500,
      },
      {
        vehiclePlate: 'SB-104',
        departureStop: 'Blantyre Bus Depot',
        departureTime: '15:30',
        arrivalAt: '17:00',
        fare: 2500,
      },
    ],
  },
  {
    name: 'Lilongwe → Mzuzu',
    stops: ['Lilongwe City Centre', 'Mzuzu Bus Depot'],
    companyName: 'YendaRoute Demo',
    pickupLocation: 'Lilongwe City Centre',
    featured: false,
    distance: 380,
    fares: [
      { from: 'Lilongwe City Centre', to: 'Mzuzu Bus Depot', amount: 3500 },
    ],
    schedules: [
      {
        vehiclePlate: 'SB-105',
        departureStop: 'Lilongwe City Centre',
        departureTime: '06:00',
        arrivalAt: '11:00',
        fare: 3500,
      },
      {
        vehiclePlate: 'SB-106',
        departureStop: 'Lilongwe City Centre',
        departureTime: '13:00',
        arrivalAt: '18:00',
        fare: 3500,
      },
    ],
  },
];

const ALL_DAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Stop) private readonly stops: Repository<Stop>,
    @InjectRepository(Route) private readonly routes: Repository<Route>,
    @InjectRepository(RouteStop)
    private readonly routeStops: Repository<RouteStop>,
    @InjectRepository(Fare) private readonly fares: Repository<Fare>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(Schedule) private readonly schedules: Repository<Schedule>,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!this.isEnabled()) {
      this.logger.log('Mock data seeding is disabled (SEED_MOCK_DATA=false)');
      return;
    }

    try {
      const users = await this.ensureUsers();
      const stops = await this.ensureStops();
      const vehicles = await this.ensureVehicles(users);
      await this.ensureRoutes(stops, vehicles);
      this.logger.log('Mock data seed complete');
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.stack ?? error.message : String(error);
      this.logger.error('Mock data seeding failed', detail);
    }
  }

  private isEnabled(): boolean {
    const raw =
      this.config.get<string>('SEED_MOCK_DATA') ??
      process.env.SEED_MOCK_DATA ??
      'true';
    return !['false', '0', 'no', 'off'].includes(raw.trim().toLowerCase());
  }

  private async ensureUsers(): Promise<Map<string, User>> {
    const users = new Map<string, User>();

    for (const seed of DEMO_USERS) {
      const existing = await this.users
        .createQueryBuilder('u')
        .where('LOWER(u.email) = LOWER(:email)', { email: seed.email })
        .getOne();

      if (existing) {
        users.set(seed.email, existing);
        continue;
      }

      const user = new User();
      user.fullName = seed.fullName;
      user.email = seed.email.toLowerCase();
      user.phoneNumber = seed.phoneNumber;
      user.passwordHash = await bcrypt.hash(seed.password, 10);
      user.role = seed.role;
      user.isActive = true;
      if (seed.licenseId) {
        user.licenseId = seed.licenseId;
      }

      users.set(seed.email, await this.users.save(user));
    }

    return users;
  }

  private async ensureStops(): Promise<Map<string, Stop>> {
    const stops = new Map<string, Stop>();

    for (const seed of DEMO_STOPS) {
      let stop = await this.stops.findOne({ where: { name: seed.name } });

      if (!stop) {
        stop = new Stop();
        stop.name = seed.name;
        stop.latitude = seed.latitude;
        stop.longitude = seed.longitude;
        stop.description = seed.description;
        stop.isActive = true;
        stop = await this.stops.save(stop);
      }

      stops.set(seed.name, stop);
    }

    return stops;
  }

  private async ensureVehicles(
    users: Map<string, User>,
  ): Promise<Map<string, Vehicle>> {
    const vehicles = new Map<string, Vehicle>();

    for (const seed of DEMO_VEHICLES) {
      let vehicle = await this.vehicles.findOne({
        where: { plateNumber: seed.plateNumber },
      });

      if (!vehicle) {
        vehicle = new Vehicle();
        vehicle.plateNumber = seed.plateNumber;
        vehicle.vehicleType = seed.vehicleType;
        vehicle.capacity = seed.capacity;
        vehicle.description = seed.description;
        vehicle.isActive = true;

        const driver = seed.driverEmail ? users.get(seed.driverEmail) : undefined;
        if (driver && driver.role === UserRole.DRIVER && driver.isActive) {
          vehicle.driverId = driver.id;
        }

        vehicle = await this.vehicles.save(vehicle);
      }

      vehicles.set(seed.plateNumber, vehicle);
    }

    return vehicles;
  }

  private async ensureRoutes(
    stops: Map<string, Stop>,
    vehicles: Map<string, Vehicle>,
  ): Promise<void> {
    for (const seed of DEMO_ROUTES) {
      const origin = this.requiredStop(stops, seed.stops[0]);
      const destination = this.requiredStop(
        stops,
        seed.stops[seed.stops.length - 1],
      );

      let route = await this.routes.findOne({ where: { name: seed.name } });

      if (!route) {
        route = new Route();
        route.name = seed.name;
        route.originStopId = origin.id;
        route.destinationStopId = destination.id;
        route.companyName = seed.companyName;
        route.pickupLocation = seed.pickupLocation;
        route.featured = seed.featured;
        route.distance = seed.distance;
        route.geometry = {
          type: 'LineString',
          coordinates: seed.stops.map((name) => {
            const stop = this.requiredStop(stops, name);
            return [stop.longitude, stop.latitude];
          }),
        };
        route.isActive = true;
        route = await this.routes.save(route);
      }

      await this.ensureRouteStops(route.id, seed.stops, stops);
      await this.ensureFares(route.id, seed.fares, stops);
      await this.ensureSchedules(route.id, seed.schedules, stops, vehicles);
    }
  }

  private async ensureRouteStops(
    routeId: number,
    names: string[],
    stops: Map<string, Stop>,
  ): Promise<void> {
    for (let index = 0; index < names.length; index++) {
      const stop = this.requiredStop(stops, names[index]);
      const sequence = index + 1;
      const existing = await this.routeStops.findOne({
        where: { routeId, stopId: stop.id },
      });

      if (existing) {
        if (existing.sequence !== sequence) {
          existing.sequence = sequence;
          await this.routeStops.save(existing);
        }
        continue;
      }

      const routeStop = new RouteStop();
      routeStop.routeId = routeId;
      routeStop.stopId = stop.id;
      routeStop.sequence = sequence;
      await this.routeStops.save(routeStop);
    }
  }

  private async ensureFares(
    routeId: number,
    fares: FareSeed[],
    stops: Map<string, Stop>,
  ): Promise<void> {
    for (const seed of fares) {
      const origin = this.requiredStop(stops, seed.from);
      const destination = this.requiredStop(stops, seed.to);

      const existing = await this.fares.findOne({
        where: {
          routeId,
          originStopId: origin.id,
          destinationStopId: destination.id,
        },
      });

      if (existing) {
        continue;
      }

      const fare = new Fare();
      fare.routeId = routeId;
      fare.originStopId = origin.id;
      fare.destinationStopId = destination.id;
      fare.amount = seed.amount;
      fare.currency = 'MWK';
      await this.fares.save(fare);
    }
  }

  private async ensureSchedules(
    routeId: number,
    schedules: ScheduleSeed[],
    stops: Map<string, Stop>,
    vehicles: Map<string, Vehicle>,
  ): Promise<void> {
    for (const seed of schedules) {
      const departureStop = this.requiredStop(stops, seed.departureStop);
      const vehicle = vehicles.get(seed.vehiclePlate);

      if (!vehicle) {
        continue;
      }

      const existing = await this.schedules.findOne({
        where: {
          routeId,
          departureStopId: departureStop.id,
          departureTime: seed.departureTime,
        },
      });

      if (existing) {
        continue;
      }

      const schedule = new Schedule();
      schedule.routeId = routeId;
      schedule.vehicleId = vehicle.id;
      schedule.departureStopId = departureStop.id;
      schedule.departureTime = seed.departureTime;
      schedule.arrivalAt = seed.arrivalAt;
      schedule.fare = seed.fare;
      schedule.daysOfWeek = [...ALL_DAYS];
      schedule.isActive = true;
      await this.schedules.save(schedule);
    }
  }

  private requiredStop(stops: Map<string, Stop>, name: string): Stop {
    const stop = stops.get(name);
    if (!stop) {
      throw new Error(`Demo stop not found: ${name}`);
    }
    return stop;
  }
}
