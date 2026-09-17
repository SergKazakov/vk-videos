import { cleanEnv, num, str, url } from "envalid"

export const env = cleanEnv(Bun.env, {
  BOT_TOKEN: str({ testDefault: "foo" }),
  CHAT_ID: num({ testDefault: 0 }),
  CLIENT_ID: str({ testDefault: "foo" }),
  CRON_TASK_TO_DELIVER_NOTIFICATIONS: str({ default: "* * * * *" }),
  CRON_TASK_TO_FETCH_VIDEOS: str({ default: "*/5 * * * *" }),
  MONGODB_URL: url({ testDefault: "mongodb://localhost" }),
})
