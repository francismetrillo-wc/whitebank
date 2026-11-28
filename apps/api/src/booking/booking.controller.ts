import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/access.decorators';
import { BookingService } from './booking.service';
import type { BookingItemView } from './booking.types';

/**
 * What loan operations read before acting. The acts themselves (submit,
 * check, retry) are routes of the application they act on, in the
 * applications controller.
 */
@ApiTags('booking')
@ApiBearerAuth()
@Controller()
export class BookingController {
  constructor(private readonly booking: BookingService) {}

  /**
   * Every application that is approved or further along towards being
   * booked, the one changed most recently first.
   */
  @Roles('LOAN_OPS', 'LOAN_OPS_SUPERVISOR')
  @Get('bookings')
  list(): Promise<BookingItemView[]> {
    return this.booking.list();
  }
}
