import { Controller, type MessageEvent, Sse } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  interval,
  map,
  merge,
  type Observable,
  of,
  takeUntil,
  timer,
} from 'rxjs';
import { AnyRole } from '../auth/access.decorators';
import { EditionTwoOnly } from '../config/edition.guard';
import type { EnvironmentVariables } from '../config/env.validation';
import { ChangeFeed } from './change-feed.service';

/** How often an open stream says it is still there. */
const PING_MS = 25_000;

/** An event with a name and nothing in it. */
const event = (type: string): MessageEvent => ({ type, data: {} });

/**
 * The stream of changes: a signed-in staff member is told, as it happens,
 * that something in lending changed. Edition 2.0 only.
 *
 * It says that something changed and nothing else: not which application,
 * not what happened to it. Whoever is told reads their page again, and what
 * they then see is decided where it always is, when the API answers that
 * read (ADR-002 R1). So the stream is open to every staff role, and tells
 * none of them anything their role may not see.
 *
 * `ready` when it opens, `changed` for each change committed, `ping` now
 * and then so that nothing on the way closes an idle connection. It ends by
 * itself after CHANGE_STREAM_MAX_MS, and the session is checked again when
 * the console opens the next one. It also ends when the application is
 * closing, so that an open stream never keeps the API from stopping.
 */
@ApiTags('changes')
@ApiBearerAuth()
@EditionTwoOnly()
@Controller('changes')
export class ChangesController {
  constructor(
    private readonly feed: ChangeFeed,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  @AnyRole()
  @Sse()
  stream(): Observable<MessageEvent> {
    return merge(
      of(event('ready')),
      this.feed.changes.pipe(map(() => event('changed'))),
      interval(PING_MS).pipe(map(() => event('ping'))),
    ).pipe(
      // Ended after its time, or when the application is closing,
      // whichever comes first.
      takeUntil(
        merge(
          timer(this.config.get('CHANGE_STREAM_MAX_MS', { infer: true })),
          this.feed.closing,
        ),
      ),
    );
  }
}
