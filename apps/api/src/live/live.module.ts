import { Module } from '@nestjs/common';
import { ChangeFeed } from './change-feed.service';
import { ChangesController } from './changes.controller';

/**
 * How a change in lending reaches a staff member's screen without a reload,
 * in edition 2.0: the listener on the database's notification channel, and
 * the stream of changes it feeds.
 */
@Module({
  controllers: [ChangesController],
  providers: [ChangeFeed],
})
export class LiveModule {}
