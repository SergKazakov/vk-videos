import { parseArgs } from "node:util"

import * as db from "./mongodb.mts"

const {
  values: { healthcheck },
} = parseArgs({
  args: Bun.argv,
  options: { healthcheck: { type: "boolean" } },
  strict: true,
  allowPositionals: true,
})

if (healthcheck) {
  try {
    await db.ping()
  } catch {
    process.exitCode = 1
  } finally {
    await db.close()
  }
} else {
  const { setupCron } = await import("./cron/index.mts")

  const stopCron = setupCron()

  let shutdownPromise: Promise<void>

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, async () => {
      shutdownPromise ??= (async () => {
        try {
          await stopCron()
        } finally {
          await db.close()
        }
      })()

      try {
        await shutdownPromise
      } catch {
        process.exitCode = 1
      }
    })
  }
}
