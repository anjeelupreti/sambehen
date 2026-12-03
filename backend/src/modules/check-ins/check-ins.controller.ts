import { Body, Controller, Get, HttpCode, HttpStatus, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { StaffRole } from '@common/constants/app.constants';
import { CurrentCustomer, CurrentStaff } from '@common/decorators/auth.decorators';
import { CustomerAuth, TeamAuth } from '@common/decorators/composite-auth.decorator';
import { ResponseMessage } from '@common/decorators/response-message.decorator';
import { ICurrentCustomer, ICurrentStaff } from '@common/interfaces/auth.interface';
import { ApiErrors, ApiOkData } from '@common/swagger/api-response.decorators';
import { CheckInsService } from './check-ins.service';
import { CheckInCalendarDto, CheckInSettingsDto, CheckInStatusDto } from './dto/check-in.dto';

@ApiTags('Customer Portal')
@Controller('me/check-in')
@CustomerAuth()
export class PlayerCheckInController {
  constructor(private readonly checkIns: CheckInsService) {}

  @Get()
  @ResponseMessage('Check-in status')
  @ApiOperation({ summary: 'Your daily check-in streak' })
  @ApiOkData(CheckInStatusDto)
  @ApiErrors(401)
  status(@CurrentCustomer() actor: ICurrentCustomer): Promise<CheckInStatusDto> {
    return this.checkIns.status(actor.id);
  }

  @Get('calendar')
  @ResponseMessage('Check-in calendar')
  @ApiOperation({ summary: 'The days you checked in during one month' })
  @ApiOkData(CheckInCalendarDto)
  @ApiErrors(401, 422)
  calendar(
    @CurrentCustomer() actor: ICurrentCustomer,
    @Query('month') month: string,
  ): Promise<CheckInCalendarDto> {
    return this.checkIns.calendar(actor.id, month);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Checked in')
  @ApiOperation({
    summary: 'Check in for today',
    description: 'Once per day; a second call returns today’s status unchanged.',
  })
  @ApiOkData(CheckInStatusDto)
  @ApiErrors(401, 404)
  checkIn(@CurrentCustomer() actor: ICurrentCustomer): Promise<CheckInStatusDto> {
    return this.checkIns.checkIn(actor.id);
  }
}

@ApiTags('Rewards')
@Controller('team/check-in-settings')
@TeamAuth()
export class CheckInSettingsController {
  constructor(private readonly checkIns: CheckInsService) {}

  @Get()
  @ResponseMessage('Check-in settings')
  @ApiOperation({ summary: 'Daily check-in settings' })
  @ApiOkData(CheckInSettingsDto)
  @ApiErrors(401)
  get(): Promise<CheckInSettingsDto> {
    return this.checkIns.settings();
  }

  @Put()
  @TeamAuth(StaffRole.MASTER)
  @ResponseMessage('Check-in settings saved')
  @ApiOperation({ summary: 'Turn daily check-in on or off and set streak rewards (master only)' })
  @ApiOkData(CheckInSettingsDto)
  @ApiErrors(401, 403, 422)
  save(
    @CurrentStaff() actor: ICurrentStaff,
    @Body() dto: CheckInSettingsDto,
  ): Promise<CheckInSettingsDto> {
    return this.checkIns.saveSettings(actor, dto);
  }
}
