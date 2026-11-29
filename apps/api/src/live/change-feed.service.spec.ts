import type { ConfigService } from '@nestjs/config';
import type { Edition } from '../config/edition';
import type { EnvironmentVariables } from '../config/env.validation';
import { ChangeFeed } from './change-feed.service';

/**
 * What the change feed does without a database: in edition 1.0 it opens no
 * connection, and when the application closes it says so to every stream,
 * whenever the stream asked. (With a database it is tested over HTTP, in
 * test/changes.e2e-spec.ts.)
 */
describe('the change feed, with no database', () => {
  const config = {
    get: () => {
      throw new Error('Edition 1.0 has no reason to read the configuration.');
    },
  } as unknown as ConfigService<EnvironmentVariables, true>;
  const editionOne = { hasBorrowerJourney: false } as Edition;

  it('opens no connection in edition 1.0: starting it reads no address and announces nothing', async () => {
    const feed = new ChangeFeed(config, editionOne);
    const announced: unknown[] = [];
    feed.changes.subscribe(() => announced.push('changed'));

    await feed.onApplicationBootstrap();

    expect(announced).toEqual([]);
    await feed.onModuleDestroy();
  });

  it('tells a stream that is open that the application is closing, and ends', async () => {
    const feed = new ChangeFeed(config, editionOne);
    const seen: string[] = [];
    feed.closing.subscribe({
      next: () => seen.push('closing'),
      complete: () => seen.push('done'),
    });
    feed.changes.subscribe({ complete: () => seen.push('no more changes') });

    await feed.onModuleDestroy();

    expect(seen).toEqual(['closing', 'done', 'no more changes']);
  });

  it('tells a stream opened just after it began to close, too, at once', async () => {
    const feed = new ChangeFeed(config, editionOne);
    await feed.onModuleDestroy();
    const seen: string[] = [];

    feed.closing.subscribe({
      next: () => seen.push('closing'),
      complete: () => seen.push('done'),
    });

    expect(seen).toEqual(['closing', 'done']);
  });
});
