/**
 * Sends pipeline moves to the server one at a time, in the order they were made.
 *
 * Each move's index is worked out on the board as it looks with every earlier move
 * applied. So when a move fails, the moves queued behind it are cancelled instead of
 * sent: their indexes assume a board the server never had.
 */

/** A move dropped because a move before it failed. Not shown to the user. */
export class MoveCancelled extends Error {
  constructor() {
    super("Move cancelled because an earlier move failed");
    this.name = "MoveCancelled";
  }
}

export function createMoveQueue() {
  let tail: Promise<void> = Promise.resolve();
  let failures = 0;

  return function enqueue<T>(send: () => Promise<T>): Promise<T> {
    // The failures seen when this move was made, on the board it was made on.
    const seen = failures;
    const result = tail.then(() => {
      if (failures !== seen) throw new MoveCancelled();
      return send();
    });
    tail = result.then(
      () => undefined,
      () => {
        failures += 1;
      },
    );
    return result;
  };
}
