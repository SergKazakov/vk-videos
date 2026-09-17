import axios, { isAxiosError } from "axios"

import { env } from "./env.mts"

export const sendMessage = async (text: string, attempts: number = 1) => {
  try {
    await axios.post(
      `https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`,
      { chat_id: env.CHAT_ID, parse_mode: "HTML", text },
    )
  } catch (error) {
    const seconds =
      attempts === 1
      && isAxiosError<{ parameters?: { retry_after?: number } }>(error)
        ? error.response?.data?.parameters?.retry_after
        : null

    if (typeof seconds !== "number") {
      throw error
    }

    await Bun.sleep(seconds * 1000)

    await sendMessage(text, 2)
  }
}
