import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { cleanUp, freshTokens, idsOf, mailboxFixture, messagesMetadata } from "../core/gmail/mailbox.testing"
import { googleGmailTrash } from "../core/gmail/trash"
import { toolError } from "../core/google/client.fixtures"
import { approvalOf, checkPin } from "./pin"

beforeEach(freshTokens)
afterEach(cleanUp)

/** The mailbox, in which the message `gone` does not exist. */
const mailboxWithout = (gone: string) =>
  mailboxFixture({
    handlers: [
      {
        method: "GET",
        url: new RegExp(`/${gone}\\?`),
        reply: { status: 404, json: { error: { status: "NOT_FOUND" } } },
      },
      messagesMetadata(),
    ],
  })

const MESSAGES = idsOf("m", 3)
const ONE = { messages: [MESSAGES[0]!] }

describe("trashing mail that is gone", () => {
  test("is refused with what Google said, and no one is asked", async () => {
    const h = await mailboxWithout(MESSAGES[0]!)
    const approval = await approvalOf(googleGmailTrash, ONE, h.ctx)
    expect(approval.refused?.code).toBe("not_found")
    expect(approval.resources).toBeUndefined()
    expect(h.writes()).toEqual([])
  })

  test("is refused the same way when it went after the prompt, not as stale", async () => {
    const { pin } = await approvalOf(
      googleGmailTrash,
      ONE,
      (await mailboxFixture({ handlers: [messagesMetadata()] })).ctx,
    )
    expect(pin).toBeDefined()
    const h = await mailboxWithout(MESSAGES[0]!)
    expect((await toolError(checkPin(googleGmailTrash, ONE, h.ctx, pin))).code).toBe("not_found")
  })

  test("is still asked about when it is one message of several, since the others can be trashed", async () => {
    const h = await mailboxWithout(MESSAGES[1]!)
    const approval = await approvalOf(googleGmailTrash, { messages: MESSAGES }, h.ctx)
    expect(approval.refused).toBeUndefined()
    expect(approval.resources).toHaveLength(MESSAGES.length)
    expect(approval.description).toBeUndefined()
  })
})
