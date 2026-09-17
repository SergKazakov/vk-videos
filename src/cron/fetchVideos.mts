import * as db from "../mongodb.mts"
import * as vk from "../vk.mts"

const run = async () => {
  const { accessToken } = await db.getAuthTokens()

  const documents = await Array.fromAsync(vk.getNewsfeed(accessToken))

  await db.saveNewVideos(documents)

  await db.markSessionAlive()
}

const refreshAuthTokens = async () => {
  const { refreshToken, deviceId } = await db.getAuthTokens()

  let tokens: Awaited<ReturnType<typeof vk.refreshAccessToken>>

  try {
    tokens = await vk.refreshAccessToken(refreshToken, deviceId)
  } catch (error) {
    const sessionExpiredAt = await db.markSessionExpired()

    if (sessionExpiredAt) {
      await db.queueNotification(
        `vk-session-expired-${sessionExpiredAt.getTime()}`,
        "Сессия VK умерла",
      )
    }

    throw error
  }

  await db.updateAuthTokens(tokens)
}

export const fetchVideos = async () => {
  try {
    await run()
  } catch (error) {
    if (!(error instanceof vk.TokenExpiredError)) {
      throw error
    }

    await refreshAuthTokens()

    await run()
  }
}
