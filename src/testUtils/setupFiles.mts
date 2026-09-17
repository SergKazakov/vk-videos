import { beforeAll, beforeEach, vi } from "vitest"

Bun.env.MONGODB_URL = `${Bun.env.MONGODB_CONNECTION_STRING}/${Bun.env.VITEST_POOL_ID}`

vi.mock("../telegram.mts")

vi.mock("../vk.mts")

let cleanup: () => Promise<void>

beforeAll(async () => {
  const db = await import("../mongodb.mts")

  cleanup = db.cleanup

  return () => db.close()
})

beforeEach(() => cleanup())
