import { env } from "../env.mts"

import { deliverNotifications } from "./deliverNotifications.mts"
import { fetchVideos } from "./fetchVideos.mts"

export const setupCron = () => {
  const jobs: Bun.CronJob[] = []

  const running = new Set<Promise<void>>()

  for (const { key, handler } of [
    {
      key: "CRON_TASK_TO_DELIVER_NOTIFICATIONS",
      handler: deliverNotifications,
    },
    { key: "CRON_TASK_TO_FETCH_VIDEOS", handler: fetchVideos },
  ] as const) {
    const pattern = env[key]

    if (!pattern) {
      continue
    }

    jobs.push(
      // Bun does not overlap successive runs of the same cron job in this process
      Bun.cron(pattern, async () => {
        console.log(
          `${handler.name} started at ${new Date().toLocaleString("ru")}`,
        )

        const task = handler()

        running.add(task)

        try {
          await task
        } catch (error) {
          console.error(
            `${handler.name}: ${Error.isError(error) ? error.message : error}`,
          )
        } finally {
          console.log(
            `${handler.name} finished at ${new Date().toLocaleString("ru")}`,
          )

          running.delete(task)
        }
      }),
    )
  }

  return async () => {
    for (const it of jobs) {
      it.stop()
    }

    await Promise.allSettled(running)
  }
}
