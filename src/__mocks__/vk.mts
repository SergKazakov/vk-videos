import { vi } from "vitest"

import type * as Vk from "../vk.mts"

export const { TokenExpiredError } =
  await vi.importActual<typeof Vk>("../vk.mts")

export const refreshAccessToken = vi.fn()

export const getNewsfeed = vi.fn()
