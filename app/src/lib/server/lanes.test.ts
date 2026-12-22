import { describe, expect, it } from "vitest";
import { Lanes } from "./lanes";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("relayer lanes", () => {
  it("runs one job at a time per lane but lanes side by side", async () => {
    const lanes = new Lanes(3);
    const active = [0, 0, 0];
    let peakPerLane = 0;
    let peakTotal = 0;
    const job = async (lane: number) => {
      active[lane]++;
      peakPerLane = Math.max(peakPerLane, active[lane]);
      peakTotal = Math.max(peakTotal, active.reduce((a, b) => a + b, 0));
      await sleep(20);
      active[lane]--;
      return lane;
    };
    const used = await Promise.all(Array.from({ length: 9 }, () => lanes.run(job)));
    expect(peakPerLane).toBe(1);
    expect(peakTotal).toBe(3);
    expect(used.sort()).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 2]);
  });

  it("keeps going after a failed job and frees its slot", async () => {
    const lanes = new Lanes(1);
    await expect(lanes.run(async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    await expect(lanes.run(async () => "ok")).resolves.toBe("ok");
    expect(lanes.load()).toEqual([0]);
  });

  it("sends new work to the least busy lane", async () => {
    const lanes = new Lanes(2);
    const slow = lanes.run(() => sleep(40).then(() => "slow"));
    const second = lanes.run(async (lane) => lane);
    expect(await second).toBe(1);
    await slow;
  });

  it("keeps new work off a resting lane", async () => {
    const lanes = new Lanes(3);
    lanes.rest(0, 60_000);
    expect(await lanes.run(async (lane) => lane)).toBe(1);
    lanes.rest(1, 60_000);
    lanes.rest(2, 60_000);
    // All resting: still runs somewhere rather than failing.
    expect(await lanes.run(async (lane) => lane)).toBe(0);
  });
});
