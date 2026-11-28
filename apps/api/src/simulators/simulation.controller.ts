import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { AnyRole, CurrentUser } from '../auth/access.decorators';
import type { AuthenticatedUser } from '../auth/staff';
import { PROBLEM_TYPES, ProblemException } from '../common/problem-details';
import {
  CALL_BEHAVIOURS,
  type CallBehaviour,
  SIMULATED_SERVICES,
  type SimulatedService,
} from './simulator-setting.entity';
import {
  type SimulatorSettingView,
  SimulatorSwitches,
} from './simulator-switches.service';

export class SetNextCallDto {
  @ApiProperty({ enum: CALL_BEHAVIOURS })
  @IsIn(CALL_BEHAVIOURS)
  nextCall!: CallBehaviour;
}

/**
 * Demonstration controls: make a simulated service fail on its next call.
 *
 * Open to every signed-in user, whatever their role. These switches touch
 * only the simulators, for one call, and never a lending record. They are
 * how the failure case is shown.
 */
@ApiTags('simulation')
@ApiBearerAuth()
@Controller('simulation')
export class SimulationController {
  constructor(private readonly switches: SimulatorSwitches) {}

  @AnyRole()
  @Get()
  list(): Promise<SimulatorSettingView[]> {
    return this.switches.list();
  }

  @AnyRole()
  @Put(':service')
  set(
    @Param('service') service: string,
    @Body() body: SetNextCallDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SimulatorSettingView> {
    if (!(SIMULATED_SERVICES as readonly string[]).includes(service)) {
      throw new ProblemException(
        404,
        PROBLEM_TYPES.notFound,
        'Not found',
        'There is no simulated service with this name.',
      );
    }
    return this.switches.set(
      service as SimulatedService,
      body.nextCall,
      user.id,
    );
  }
}
