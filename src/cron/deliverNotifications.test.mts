import { expect, it } from "vitest"

import { sendMessage } from "../__mocks__/telegram.mts"
import { createOutbox, expectOutbox } from "../testUtils/index.mts"

import { deliverNotifications } from "./deliverNotifications.mts"

it("should leave failed notifications pending for the next run", async () => {
  await createOutbox()

  const error = new Error("foo")

  sendMessage.mockRejectedValueOnce(error)

  await expect(deliverNotifications()).rejects.toBe(error)

  await expectOutbox({ expected: { sentAt: null } })

  await deliverNotifications()

  await expectOutbox({ expected: { sentAt: expect.any(Date) } })
})

it("should send notifications", async () => {
  await Promise.all([
    createOutbox({ _id: "first" }),
    createOutbox({ _id: "second" }),
    createOutbox({ _id: "already-sent", sentAt: new Date() }),
  ])

  await deliverNotifications()

  expect(sendMessage).toHaveBeenCalledTimes(2)

  await expectOutbox({
    filter: { _id: "first" },
    expected: { sentAt: expect.any(Date) },
  })

  await expectOutbox({
    filter: { _id: "second" },
    expected: { sentAt: expect.any(Date) },
  })
})
