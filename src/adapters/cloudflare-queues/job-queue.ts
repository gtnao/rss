type Config<Job> = { queue: Queue<Job> };

// What sendBatch takes at once.
const batchSize = 100;

export function createCloudflareJobQueue<Job>(config: Config<Job>) {
  return {
    async enqueue({ jobs }: { jobs: Job[] }) {
      for (let start = 0; start < jobs.length; start += batchSize) {
        await config.queue.sendBatch(
          jobs.slice(start, start + batchSize).map((job) => ({ body: job })),
        );
      }
    },
  };
}
