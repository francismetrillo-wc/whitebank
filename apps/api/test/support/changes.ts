import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Client } from 'pg';
import type { TestApi } from './api';

/**
 * Test support for the stream of changes (edition 2.0): a stream opened
 * over a real connection, as the staff console's server opens it, and a
 * connection of the test's own that listens on the database's channel, as
 * the API's does.
 */

/** One server-sent event as it was read. */
export interface SentEvent {
  type: string;
  data: string;
}

/** An answer to a request for the stream: a stream, or a refusal. */
export interface OpenedStream {
  status: number;
  contentType: string;
  /** The events read so far, in order. */
  events: SentEvent[];
  /** Everything the answer carried so far, as text. */
  text(): string;
  /** Resolves once `count` events of a type have been read; rejects after `withinMs`. */
  waitFor(type: string, count?: number, withinMs?: number): Promise<void>;
  /** Resolves when the server ends the answer. */
  ended: Promise<void>;
  /** The answer's body read as JSON, for a refusal. Waits for its end. */
  problem(): Promise<{ type?: string; status?: number }>;
  close(): void;
}

/** The address a test API listens on, starting it to listen if it is not yet. */
async function addressOf(app: TestApi): Promise<AddressInfo> {
  const server = app.getHttpServer() as unknown as Server;
  if (!server.listening) {
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', () => resolve()),
    );
  }
  return server.address() as AddressInfo;
}

/** Reads what has arrived as server-sent events: blocks divided by a blank line. */
function parse(text: string): SentEvent[] {
  return text
    .split('\n\n')
    .slice(0, -1)
    .map((block) => {
      const field = (name: string) =>
        block
          .split('\n')
          .filter((line) => line.startsWith(`${name}:`))
          .map((line) => line.slice(name.length + 1).trim())
          .join('\n');
      return { type: field('event') || 'message', data: field('data') };
    });
}

/**
 * Asks for the stream of changes with a credential, or with none, and
 * resolves once the answer's status and headers are in.
 */
export async function openChanges(
  app: TestApi,
  token: string | null,
): Promise<OpenedStream> {
  const { port } = await addressOf(app);
  return new Promise<OpenedStream>((resolve, reject) => {
    const asking = httpRequest(
      {
        host: '127.0.0.1',
        port,
        path: '/api/changes',
        method: 'GET',
        headers: {
          Accept: 'text/event-stream',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (response) => {
        let received = '';
        const waiting = new Set<() => void>();
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => {
          received += chunk;
          for (const look of [...waiting]) look();
        });
        const ended = new Promise<void>((done) => {
          response.once('end', done);
          response.once('close', done);
        });
        const stream: OpenedStream = {
          status: response.statusCode ?? 0,
          contentType: String(response.headers['content-type'] ?? ''),
          get events() {
            return parse(received);
          },
          text: () => received,
          waitFor(type, count = 1, withinMs = 2_000) {
            return new Promise<void>((found, late) => {
              const seen = () =>
                parse(received).filter((one) => one.type === type).length;
              const look = () => {
                if (seen() < count) return;
                clearTimeout(timer);
                waiting.delete(look);
                found();
              };
              const timer = setTimeout(() => {
                waiting.delete(look);
                late(
                  new Error(
                    `Waited ${withinMs} ms for ${count} "${type}" event(s); read ${seen()}. Received: ${JSON.stringify(received)}`,
                  ),
                );
              }, withinMs);
              waiting.add(look);
              look();
            });
          },
          ended,
          async problem() {
            await ended;
            return JSON.parse(received) as { type?: string; status?: number };
          },
          close: () => asking.destroy(),
        };
        resolve(stream);
      },
    );
    asking.once('error', reject);
    asking.end();
  });
}

/** A connection of the test's own, listening where lending announces. */
export interface ChannelListener {
  /** The payload of each notification received so far, in order. */
  payloads: string[];
  /** Resolves once `count` notifications are in; rejects after `withinMs`. */
  waitFor(count: number, withinMs?: number): Promise<void>;
  end(): Promise<void>;
}

export async function listenOn(channel: string): Promise<ChannelListener> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  const payloads: string[] = [];
  const waiting = new Set<() => void>();
  client.on('notification', (message) => {
    payloads.push(message.payload ?? '');
    for (const look of [...waiting]) look();
  });
  await client.connect();
  await client.query(`LISTEN ${channel}`);
  return {
    payloads,
    waitFor(count, withinMs = 2_000) {
      return new Promise<void>((found, late) => {
        const look = () => {
          if (payloads.length < count) return;
          clearTimeout(timer);
          waiting.delete(look);
          found();
        };
        const timer = setTimeout(() => {
          waiting.delete(look);
          late(
            new Error(
              `Waited ${withinMs} ms for ${count} notification(s); received ${payloads.length}.`,
            ),
          );
        }, withinMs);
        waiting.add(look);
        look();
      });
    },
    end: () => client.end(),
  };
}

/** A pause, for a test that has to show that nothing arrives. */
export const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
