import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * The simulated services that run outside lending (ADR-005 R6), started
 * for a test as they are started for real: each as a process of its own,
 * from its own package, on a free port, with a data directory that is
 * empty or holds what the test wrote there. The API under test reaches
 * them over HTTP through its adapters, so what is tested is the adapter
 * and the service together, not a stand-in for either.
 */
export type OutsideServiceName =
  'customer-profile' | 'fraud-check' | 'e-signature';

export type NextCall = 'OK' | 'OUTAGE' | 'TIMEOUT';

export interface OutsideService {
  name: OutsideServiceName;
  /** Where it listens, for example http://127.0.0.1:53124. */
  url: string;
  /**
   * Its state, as it now is on disk: what a test changes and starts
   * another service on. Null for a service that keeps none.
   */
  readState<T>(): T | null;
  /** Sets how it answers its next call, through its own control. */
  setNextCall(nextCall: NextCall): Promise<void>;
  /** Calls it directly, as a test that wants to see its state does. */
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body: unknown): Promise<{ status: number; body: T }>;
  stop(): Promise<void>;
}

const REPOSITORY = join(__dirname, '..', '..', '..', '..');
/** The file each service keeps its state in, inside its data directory. */
const STATE_FILE: Partial<Record<OutsideServiceName, string>> = {
  'customer-profile': 'customer-profile.json',
  'e-signature': 'e-signature.json',
};

/**
 * Starts one service. `state`, when given, is written as the service's
 * state file before it starts: that is how a test gets a customer with no
 * account, or a customer the service does not know.
 */
export async function startOutside(
  name: OutsideServiceName,
  options: { state?: unknown } = {},
): Promise<OutsideService> {
  const dataDir = mkdtempSync(join(tmpdir(), `whitebank-${name}-`));
  const stateFile = STATE_FILE[name];
  if (options.state !== undefined) {
    if (!stateFile) throw new Error(`The ${name} keeps no state.`);
    writeFileSync(join(dataDir, stateFile), JSON.stringify(options.state));
  }

  const child: ChildProcess = spawn(
    process.execPath,
    [join(REPOSITORY, 'simulated-services', name, 'src', 'main.js')],
    {
      env: {
        ...process.env,
        PORT: '0',
        HOST: '127.0.0.1',
        DATA_DIR: dataDir,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  const port = await new Promise<number>((resolve, reject) => {
    let output = '';
    const failed = (why: string) => {
      // Nothing is left behind by a start that failed.
      child.removeAllListeners('exit');
      if (child.exitCode === null) child.kill('SIGKILL');
      rmSync(dataDir, { recursive: true, force: true });
      reject(new Error(`The ${name} did not start: ${why}\n${output}`));
    };
    const timer = setTimeout(() => failed('no port after 15 seconds'), 15_000);
    child.stdout?.on('data', (chunk: Buffer) => {
      output += chunk.toString();
      const listening = /listening on (\d+)/.exec(output);
      if (listening) {
        clearTimeout(timer);
        resolve(Number(listening[1]));
      }
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      failed(`it exited with code ${code}`);
    });
    child.once('error', (error) => {
      clearTimeout(timer);
      failed(error.message);
    });
  });
  const url = `http://127.0.0.1:${port}`;

  const call = async (
    method: string,
    path: string,
    body?: unknown,
  ): Promise<{ status: number; body: unknown }> => {
    const response = await fetch(url + path, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? (JSON.parse(text) as unknown) : undefined,
    };
  };

  return {
    name,
    url,
    readState<T>() {
      return stateFile
        ? (JSON.parse(readFileSync(join(dataDir, stateFile), 'utf8')) as T)
        : null;
    },
    async setNextCall(nextCall) {
      const answer = await call('PUT', '/control', { nextCall });
      if (answer.status !== 200) {
        throw new Error(`The ${name} refused the setting ${nextCall}.`);
      }
    },
    async get<T>(path: string) {
      return (await call('GET', path)).body as T;
    },
    async post<T>(path: string, body: unknown) {
      const answer = await call('POST', path, body);
      return { status: answer.status, body: answer.body as T };
    },
    async stop() {
      if (child.exitCode === null) {
        await new Promise<void>((resolve) => {
          // Asked to stop; stopped, if it has not within three seconds.
          const force = setTimeout(() => child.kill('SIGKILL'), 3_000);
          child.once('exit', () => {
            clearTimeout(force);
            resolve();
          });
          child.kill('SIGTERM');
        });
      }
      rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

/** The three services, started together. */
export interface OutsideServices {
  customerProfile: OutsideService;
  fraudCheck: OutsideService;
  eSignature: OutsideService;
  /** The configuration an edition 2.0 API needs to reach them. */
  env: Record<string, string>;
  /** Every failure control back to answering normally. */
  answerNormally(): Promise<void>;
  stop(): Promise<void>;
}

export async function startOutsideServices(
  options: { customerProfileState?: unknown } = {},
): Promise<OutsideServices> {
  const started = await Promise.allSettled([
    startOutside('customer-profile', { state: options.customerProfileState }),
    startOutside('fraud-check'),
    startOutside('e-signature'),
  ]);
  const failed = started.find((one) => one.status === 'rejected');
  if (failed) {
    // One did not start: the ones that did are stopped before the test
    // file is told, so that none outlives it.
    await Promise.all(
      started.flatMap((one) =>
        one.status === 'fulfilled' ? [one.value.stop()] : [],
      ),
    );
    throw failed.reason;
  }
  const [customerProfile, fraudCheck, eSignature] = started.map(
    (one) => (one as PromiseFulfilledResult<OutsideService>).value,
  );
  const all = [customerProfile, fraudCheck, eSignature];
  return {
    customerProfile,
    fraudCheck,
    eSignature,
    env: {
      CUSTOMER_PROFILE_URL: customerProfile.url,
      FRAUD_CHECK_URL: fraudCheck.url,
      ESIGNATURE_URL: eSignature.url,
    },
    async answerNormally() {
      await Promise.all(all.map((service) => service.setNextCall('OK')));
    },
    async stop() {
      await Promise.all(all.map((service) => service.stop()));
    },
  };
}
