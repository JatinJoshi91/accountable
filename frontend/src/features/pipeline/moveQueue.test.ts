import { describe, expect, it } from "vitest";
import { createMoveQueue, MoveCancelled } from "./moveQueue";

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("move queue", () => {
  it("sends moves one at a time, in order", async () => {
    const enqueue = createMoveQueue();
    const sent: string[] = [];
    const first = deferred<string>();
    const a = enqueue(() => {
      sent.push("a");
      return first.promise;
    });
    const b = enqueue(async () => {
      sent.push("b");
      return "b";
    });
    await Promise.resolve();
    expect(sent).toEqual(["a"]);
    first.resolve("a");
    expect(await a).toBe("a");
    expect(await b).toBe("b");
    expect(sent).toEqual(["a", "b"]);
  });

  it("cancels moves queued behind a failed one, without sending them", async () => {
    const enqueue = createMoveQueue();
    const sent: string[] = [];
    const first = deferred<string>();
    const a = enqueue(() => {
      sent.push("a");
      return first.promise;
    });
    const b = enqueue(async () => {
      sent.push("b");
      return "b";
    });
    const c = enqueue(async () => {
      sent.push("c");
      return "c";
    });
    first.reject(new Error("server"));
    await expect(a).rejects.toThrow("server");
    await expect(b).rejects.toBeInstanceOf(MoveCancelled);
    await expect(c).rejects.toBeInstanceOf(MoveCancelled);
    expect(sent).toEqual(["a"]);
  });

  it("sends a move made after the failure", async () => {
    const enqueue = createMoveQueue();
    await expect(enqueue(() => Promise.reject(new Error("server")))).rejects.toThrow("server");
    expect(await enqueue(async () => "next")).toBe("next");
  });
});
