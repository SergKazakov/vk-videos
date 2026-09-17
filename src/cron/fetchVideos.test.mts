import { AxiosError } from "axios"
import { expect, it } from "vitest"

import {
  TokenExpiredError,
  getNewsfeed,
  refreshAccessToken,
} from "../__mocks__/vk.mts"
import type * as db from "../mongodb.mts"
import {
  createAuth,
  expectAuth,
  expectOutbox,
  expectVideo,
} from "../testUtils/index.mts"

import { fetchVideos } from "./fetchVideos.mts"

const makeError = async function* (error: Error) {
  yield* []

  throw error
}

const video: db.VideoToSave = {
  _id: { id: 0, ownerId: 1 },
  title: `<foo & 'bar' "baz">`,
}

const makeNewsfeed = async function* (documents = [video]) {
  yield* documents
}

it("should refresh an expired token and retry fetching videos", async () => {
  await createAuth()

  const tokens = { accessToken: "foo", refreshToken: "bar" }

  refreshAccessToken.mockResolvedValueOnce(tokens)

  getNewsfeed
    .mockReturnValueOnce(makeError(new TokenExpiredError("foo")))
    .mockReturnValueOnce(makeNewsfeed())

  await fetchVideos()

  expect(refreshAccessToken).toHaveBeenCalledWith("refreshToken", "deviceId")

  await expectAuth({ expected: tokens })

  await expectVideo()
})

it("should queue a notification when refreshing an expired token fails", async () => {
  await createAuth()

  getNewsfeed.mockReturnValueOnce(makeError(new TokenExpiredError("foo")))

  const refreshError = new AxiosError("foo")

  refreshAccessToken.mockRejectedValueOnce(refreshError)

  await expect(fetchVideos()).rejects.toBe(refreshError)

  await expectAuth({ expected: { sessionExpiredAt: expect.any(Date) } })

  await expectOutbox({
    filter: { _id: /^vk-session-expired-/ },
    expected: { sentAt: null, text: "Сессия VK умерла" },
  })
})

it("should persist fetched videos and queue a notification", async () => {
  await createAuth({ sessionExpiredAt: new Date() })

  getNewsfeed.mockReturnValueOnce(makeNewsfeed([video, video]))

  await fetchVideos()

  await expectAuth({ filter: { sessionExpiredAt: { $exists: false } } })

  await expectVideo()

  await expectOutbox({
    filter: { _id: "video:1_0" },
    expected: {
      sentAt: null,
      text: '<a href="https://vk.ru/video1_0">&lt;foo &amp; &#x27;bar&#x27; &quot;baz&quot;&gt;</a>',
    },
  })
})
