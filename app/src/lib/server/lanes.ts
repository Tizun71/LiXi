// A set of independent queues. Each lane runs its jobs one at a time (one Stellar account,
// one sequence number); different lanes run side by side. New work goes to the lane with
// the fewest jobs waiting, so one slow transaction doesn't hold up everyone else.

export class Lanes {
  private tails: Promise<unknown>[];
  private waiting: number[];

  constructor(count: number) {
    if (!Number.isInteger(count) || count < 1) throw new Error("need at least one lane");
    this.tails = Array.from({ length: count }, () => Promise.resolve());
    this.waiting = Array.from({ length: count }, () => 0);
  }

  get size() {
    return this.tails.length;
  }

  /** Jobs queued or running per lane, for logs and tests. */
  load(): number[] {
    return [...this.waiting];
  }

  /** Runs `job(lane)` on the least busy lane; ties go to the lowest lane number. */
  run<T>(job: (lane: number) => Promise<T>): Promise<T> {
    let lane = 0;
    for (let i = 1; i < this.waiting.length; i++) if (this.waiting[i] < this.waiting[lane]) lane = i;
    this.waiting[lane]++;
    const start = () => job(lane);
    const result = this.tails[lane].then(start, start);
    const done = result.finally(() => this.waiting[lane]--);
    this.tails[lane] = done.catch(() => undefined);
    return result;
  }
}
