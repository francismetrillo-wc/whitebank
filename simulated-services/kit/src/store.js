// @ts-check
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

/**
 * A service's state, kept in one JSON file.
 *
 * It is read once, at start. `save` writes the whole state to a temporary
 * file and renames it over the real one, synchronously, so the file is
 * always one complete state. A service changes its state and saves it in
 * one synchronous step with the look-up of the key the change is made
 * under; since a Node process runs one such step at a time, a key is used
 * once however many requests carry it (ADR-005 R8). The limit is one
 * process for each file.
 *
 * Without a directory the state lives in memory only, which is what a unit
 * test wants.
 *
 * @template T
 * @param {{ dir?: string, file: string, initial: () => T }} options
 * @returns {{ state: T, save: () => void }}
 */
export function createStore({ dir, file, initial }) {
  if (!dir) return { state: initial(), save: () => {} };

  mkdirSync(dir, { recursive: true });
  const path = join(dir, file);
  /** @type {T} */
  let state;
  if (existsSync(path)) {
    try {
      state = JSON.parse(readFileSync(path, "utf8"));
    } catch {
      // Starting from the first state instead would quietly forget what
      // the service did. It stops, and says which file to look at.
      throw new Error(
        `The state file ${path} cannot be read as JSON. Repair it or remove it; the service will not start over it.`,
      );
    }
  } else {
    state = initial();
  }

  const save = () => {
    const draft = `${path}.writing`;
    writeFileSync(draft, JSON.stringify(state, null, 2));
    renameSync(draft, path);
  };
  // A first start leaves its first state on disk, so the file is the whole
  // truth from then on.
  if (!existsSync(path)) save();
  return { state, save };
}
