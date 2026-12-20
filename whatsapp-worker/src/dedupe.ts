import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const MAX_IDS = 5000;

/**
 * Message ids already forwarded, persisted as JSON so a restart does not
 * re-ingest redelivered messages. Writes are serialized and atomic
 * (tmp file + rename); the oldest ids are dropped once the cap is reached.
 */
export class ProcessedIds {
  private readonly ids: Set<string>;
  private writeChain: Promise<void> = Promise.resolve();

  private constructor(
    private readonly file: string,
    ids: Iterable<string>,
  ) {
    this.ids = new Set(ids);
  }

  static async load(file: string): Promise<ProcessedIds> {
    try {
      const raw = await readFile(file, "utf8");
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return new ProcessedIds(
          file,
          parsed.filter((v): v is string => typeof v === "string"),
        );
      }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error(`[dedupe] could not read ${file}:`, e);
      }
    }
    return new ProcessedIds(file, []);
  }

  has(id: string): boolean {
    return this.ids.has(id);
  }

  async add(id: string): Promise<void> {
    this.ids.add(id);
    if (this.ids.size > MAX_IDS) {
      const oldest = this.ids.values().next().value;
      if (oldest !== undefined) this.ids.delete(oldest);
    }
    await this.persist();
  }

  private persist(): Promise<void> {
    this.writeChain = this.writeChain
      .then(async () => {
        await mkdir(dirname(this.file), { recursive: true });
        const tmp = `${this.file}.tmp`;
        await writeFile(tmp, JSON.stringify([...this.ids]), "utf8");
        await rename(tmp, this.file);
      })
      .catch((e) => console.error(`[dedupe] could not write ${this.file}:`, e));
    return this.writeChain;
  }
}
