import { DurableObject } from "cloudflare:workers";
import type { JobOutcome } from "./queues";

// Where the work behind the queues and the schedule is done. The Worker only
// receives a message or a tick and hands it on: reading a feed or an
// article's page takes far more CPU time than an invocation of the Worker
// may spend on the free plan, and what that took was taken out on the pages
// asked for afterwards.
export class JobRunner extends DurableObject<Env> {
  // Does the job a message of the named queue carries. Not named after the
  // Worker's own handlers (queue, scheduled): those names are not callable
  // on an object from outside.
  async runJob(name: string, body: unknown): Promise<JobOutcome> {
    // The handlers bring libraries no page needs: loaded when they run.
    const { queueHandlers } = await import("./queues");
    const handle = queueHandlers[name];
    if (handle == null) {
      throw new Error(`No handler for the queue ${name}`);
    }
    return handle(body);
  }

  async runSchedule(): Promise<void> {
    await (await import("./scheduled")).runScheduled();
  }
}
