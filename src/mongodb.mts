import { type AnyBulkWriteOperation, MongoClient } from "mongodb"

import { env } from "./env.mts"

const mongoClient = await MongoClient.connect(env.MONGODB_URL)

export const close = () => mongoClient.close()

const db = mongoClient.db()

export const ping = () => db.command({ ping: 1 })

export type AuthSchema = {
  _id: string
  updatedAt: Date
  sessionExpiredAt?: Date
  accessToken: string
  refreshToken: string
  deviceId: string
}

export const authCollection = db.collection<AuthSchema>("auth")

export const AUTH_DOC_ID = "tokens"

export const getAuthTokens = async () => {
  const tokens = await authCollection.findOne({ _id: AUTH_DOC_ID })

  if (!tokens) {
    throw new Error("No tokens in db")
  }

  return tokens
}

export const updateAuthTokens = (
  attrs: Pick<AuthSchema, "accessToken" | "refreshToken">,
) =>
  authCollection.updateOne(
    { _id: AUTH_DOC_ID },
    {
      $set: { updatedAt: new Date(), ...attrs },
      $unset: { sessionExpiredAt: "" },
    },
  )

export const markSessionExpired = async () => {
  const sessionExpiredAt = new Date()

  const tokens = await authCollection.findOneAndUpdate(
    { _id: AUTH_DOC_ID },
    [
      {
        $set: {
          sessionExpiredAt: {
            $ifNull: ["$sessionExpiredAt", sessionExpiredAt],
          },
        },
      },
    ],
    { projection: { sessionExpiredAt: true }, returnDocument: "after" },
  )

  return tokens?.sessionExpiredAt
}

export const markSessionAlive = () =>
  authCollection.updateOne(
    { _id: AUTH_DOC_ID, sessionExpiredAt: { $exists: true } },
    { $unset: { sessionExpiredAt: "" } },
  )

export type VideoSchema = { _id: { id: number; ownerId: number } }

export const videoCollection = db.collection<VideoSchema>("videos")

export type VideoToSave = { _id: VideoSchema["_id"]; title: string }

export type OutboxSchema = {
  _id: string
  createdAt: Date
  sentAt: Date | null
  text: string
}

export const outboxCollection = db.collection<OutboxSchema>("outbox")

export const cleanup = async () => {
  await Promise.all([
    authCollection.deleteMany(),
    videoCollection.deleteMany(),
    outboxCollection.deleteMany(),
  ])
}

export const deliverNotifications = async (
  sendMessage: (text: string) => Promise<unknown>,
) => {
  const cursor = outboxCollection
    .find({ sentAt: null })
    .sort({ createdAt: 1 })
    .limit(500)

  for await (const { _id, text } of cursor) {
    await sendMessage(text)

    await outboxCollection.updateOne({ _id }, { $set: { sentAt: new Date() } })
  }
}

export const queueNotification = (id: string, text: string) =>
  outboxCollection.updateOne(
    { _id: id },
    { $setOnInsert: { createdAt: new Date(), sentAt: null, text } },
    { upsert: true },
  )

const getNotificationId = ({ id, ownerId }: VideoSchema["_id"]) =>
  `video:${ownerId}_${id}`

export const saveNewVideos = async (documents: VideoToSave[]) => {
  if (documents.length === 0) {
    return
  }

  const existingVideos = await videoCollection
    .find({ _id: { $in: documents.map(({ _id }) => _id) } })
    .project({ _id: true })
    .toArray()

  const existingNotificationIds = new Set(
    existingVideos.map(({ _id }) => getNotificationId(_id)),
  )

  const createdAt = new Date()

  const { outboxOperations, videoDocuments } = documents.reduce<{
    outboxOperations: AnyBulkWriteOperation<OutboxSchema>[]
    videoDocuments: VideoSchema[]
  }>(
    (acc, { _id, title }) => {
      const notificationId = getNotificationId(_id)

      if (existingNotificationIds.has(notificationId)) {
        return acc
      }

      existingNotificationIds.add(notificationId)

      acc.outboxOperations.push({
        updateOne: {
          filter: { _id: notificationId },
          update: {
            $setOnInsert: {
              createdAt,
              sentAt: null,
              text: `<a href="https://vk.ru/video${_id.ownerId}_${_id.id}">${Bun.escapeHTML(title)}</a>`,
            },
          },
          upsert: true,
        },
      })

      acc.videoDocuments.push({ _id })

      return acc
    },
    { outboxOperations: [], videoDocuments: [] },
  )

  if (videoDocuments.length === 0) {
    return
  }

  await outboxCollection.bulkWrite(outboxOperations)

  await videoCollection.insertMany(videoDocuments, { ordered: false })
}
