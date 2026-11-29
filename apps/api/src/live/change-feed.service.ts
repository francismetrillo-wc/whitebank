import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'pg';
import { type Observable, ReplaySubject, Subject } from 'rxjs';
import { Edition } from '../config/edition';
import type { EnvironmentVariables } from '../config/env.validation';
import { CHANGE_CHANNEL } from './change-channel';

/** What the listening connection calls itself, so that it can be told apart. */
export const CHANGE_FEED_CONNECTION = 'whitebank-change-feed';

/** How long to wait before connecting again after the connection is lost. */
const RECONNECT_MS = 1_000;

/** How long a connection may take to be made before it counts as lost. */
const CONNECT_TIMEOUT_MS = 5_000;

/**
 * Hears lending's announcements and passes each on to whoever is listening
 * in this process.
 *
 * Every state change announces itself with a PostgreSQL NOTIFY inside its
 * own transaction (CaseHistoryService.record). The database delivers a
 * notification when its transaction commits and never otherwise, so what
 * arrives here is exactly the changes that happened.
 *
 * One connection of its own listens, for the life of the application. It
 * cannot be one of the pool's: a notification is delivered to the
 * connection that asked for it, and a pool hands its connections back.
 *
 * If the connection is lost, it is opened again, and everyone is told that
 * something changed, because a change may have been committed while nobody
 * was listening.
 *
 * Edition 2.0 only (ADR-005 R2). In edition 1.0 nothing is announced and
 * this opens no connection.
 */
@Injectable()
export class ChangeFeed implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ChangeFeed.name);
  private readonly announced = new Subject<void>();
  // Replayed, so that a stream opened in the instant after the
  // application began to close is ended at once too.
  private readonly ended = new ReplaySubject<void>(1);
  private client: Client | null = null;
  private retry: NodeJS.Timeout | null = null;
  private stopped = false;
  /** True once a connection that was listening has been lost. */
  private missedSome = false;

  constructor(
    private readonly config: ConfigService<EnvironmentVariables, true>,
    private readonly edition: Edition,
  ) {}

  /** One value for each change committed, and one after a reconnection. */
  get changes(): Observable<void> {
    return this.announced.asObservable();
  }

  /** One value, when the application is closing: every stream ends then. */
  get closing(): Observable<void> {
    return this.ended.asObservable();
  }

  async onApplicationBootstrap(): Promise<void> {
    if (this.edition.hasBorrowerJourney) await this.listen();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    if (this.retry) clearTimeout(this.retry);
    // Open streams are ended first: a server waits for its open
    // connections before it closes, and a stream would keep it waiting.
    this.ended.next();
    this.ended.complete();
    this.announced.complete();
    const client = this.client;
    this.client = null;
    // Ending it is asked for and waited for, so that no connection is left.
    await client?.end().catch(() => undefined);
  }

  private async listen(): Promise<void> {
    const client = new Client({
      connectionString: this.config.get('DATABASE_URL', { infer: true }),
      application_name: CHANGE_FEED_CONNECTION,
      // A database that accepts the connection and then says nothing does
      // not hold the start of the API for ever: it is tried again.
      connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
      // So that a connection cut without a word is noticed, and replaced.
      keepAlive: true,
    });
    client.on('notification', (message) => {
      if (message.channel === CHANGE_CHANNEL) this.announced.next();
    });
    // Either means the connection is gone: the server ended it, or the
    // network did.
    client.on('error', () => this.lost(client));
    client.on('end', () => this.lost(client));
    this.client = client;
    try {
      await client.connect();
      await client.query(`LISTEN ${CHANGE_CHANNEL}`);
    } catch {
      this.lost(client);
      return;
    }
    if (this.missedSome && !this.stopped) {
      this.missedSome = false;
      this.announced.next();
    }
  }

  /** The connection is gone: try again shortly, once, whoever reports it. */
  private lost(client: Client): void {
    if (this.stopped || this.client !== client) return;
    this.client = null;
    this.missedSome = true;
    this.logger.warn(
      `The connection that listens for changes was lost. Connecting again in ${RECONNECT_MS} ms.`,
    );
    client.removeAllListeners();
    // A connection already broken has nothing to end; errors are expected.
    client.on('error', () => undefined);
    void client.end().catch(() => undefined);
    this.retry = setTimeout(() => void this.listen(), RECONNECT_MS);
  }
}
