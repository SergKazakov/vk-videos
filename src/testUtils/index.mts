import { type Collection, type Document, type Filter } from "mongodb"
import { expect } from "vitest"

import * as db from "../mongodb.mts"

export const createAuth = (attrs?: Partial<db.AuthSchema>) =>
  db.authCollection.insertOne({
    _id: db.AUTH_DOC_ID,
    updatedAt: new Date(),
    accessToken: "accessToken",
    refreshToken: "refreshToken",
    deviceId: "deviceId",
    ...attrs,
  })

export const createOutbox = (attrs?: Partial<db.OutboxSchema>) =>
  db.outboxCollection.insertOne({
    _id: "_id",
    createdAt: new Date(),
    sentAt: null,
    text: "text",
    ...attrs,
  })

const createDocumentAssertion =
  <T extends Document>(collection: Collection<T>, defaultFilter: Filter<T>) =>
  async ({
    filter = defaultFilter,
    expected = {},
  }: { filter?: Filter<T>; expected?: Partial<T> } = {}) => {
    const document = await collection.findOne(filter)

    expect(document).not.toBeNull()

    expect(document).toMatchObject(expected)
  }

export const expectAuth = createDocumentAssertion(db.authCollection, {
  _id: db.AUTH_DOC_ID,
})

export const expectVideo = createDocumentAssertion(db.videoCollection, {
  _id: { id: 0, ownerId: 1 },
})

export const expectOutbox = createDocumentAssertion(db.outboxCollection, {
  _id: "_id",
})
