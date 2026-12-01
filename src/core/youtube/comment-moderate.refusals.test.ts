import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { toolError } from "../google/client.fixtures"
import {
  CHANNEL,
  COMMENT_THREADS_URL,
  OTHER_CHANNEL,
  OTHER_THREAD,
  OTHER_VIDEO,
  READ_ONLY_CREDENTIAL,
  THREAD,
  TITLE,
  VIDEO,
  cleanUp,
  commentsHandler,
  freshTokens,
  moderateHandler,
  refusal,
  respond,
  threadResource,
  threadsHandler,
  topComment,
  videoHandler,
  writableVideo,
  writeFixture,
  type WriteFixture,
} from "./write.testing"

beforeEach(freshTokens)
afterEach(cleanUp)

const FOREIGN = writableVideo({ snippet: { channelId: OTHER_CHANNEL } })

describe("google_youtube_comment_moderate: comments that are not the channel's to moderate", () => {
  test("a comment on another channel's video is forbidden, names the video and sends nothing", async () => {
    const h = await writeFixture({ handlers: [videoHandler(FOREIGN)] })

    const error = await toolError(h.commentModerate.run())

    expect(error.code).toBe("forbidden")
    expect(error.message).toContain(`"${TITLE}"`)
    expect(error.message).toContain(VIDEO)
    expect(error.message).toContain("Nothing was sent")
    expect(h.writes()).toEqual([])
  })

  test("one comment on another channel's video among the channel's own refuses the whole call", async () => {
    const elsewhere = {
      ...writableVideo({ snippet: { channelId: OTHER_CHANNEL, title: "Elsewhere" } }),
      id: OTHER_VIDEO,
    }
    const h = await writeFixture({
      handlers: [
        commentsHandler(topComment(THREAD), topComment(OTHER_THREAD, "Other.", { videoId: OTHER_VIDEO })),
        videoHandler(writableVideo(), elsewhere),
      ],
    })

    const error = await toolError(h.commentModerate.run({ comments: [THREAD, OTHER_THREAD] }))

    expect(error.code).toBe("forbidden")
    expect(error.message).toContain(`"Elsewhere" (${OTHER_VIDEO})`)
    expect(error.message).not.toContain(VIDEO + ")")
    expect(h.writes()).toEqual([])
  })

  test("a comment Google does not return is not_found, naming every id it left out", async () => {
    const h = await writeFixture()

    const error = await toolError(h.commentModerate.run({ comments: [THREAD, "UgxGone1", "UgxGone2"] }))

    expect(error.code).toBe("not_found")
    expect(error.message).toContain('"UgxGone1"')
    expect(error.message).toContain('"UgxGone2"')
    expect(error.message).not.toContain(THREAD)
    expect(h.writes()).toEqual([])
  })

  test("a comment neither listed nor among the held threads is not_found, and nothing is sent", async () => {
    const h = await writeFixture({
      handlers: [respond(COMMENT_THREADS_URL, { json: { items: [threadResource(OTHER_THREAD)] } })],
    })

    const error = await toolError(h.commentModerate.run({ comments: [THREAD, "UgxGone1"] }))

    expect(error.code).toBe("not_found")
    expect(error.message).toContain('"UgxGone1"')
    expect(error.message).not.toContain(THREAD)
    expect(h.lines().filter((line) => line === `GET ${COMMENT_THREADS_URL}`)).toHaveLength(1)
    expect(h.writes()).toEqual([])
  })

  test("the held threads are read for 10 pages at most", async () => {
    const h = await writeFixture({
      handlers: [respond(COMMENT_THREADS_URL, { json: { items: [], nextPageToken: "more" } })],
    })

    const error = await toolError(h.commentModerate.run({ comments: ["UgxGone1"] }))

    expect(error.code).toBe("not_found")
    expect(h.lines().filter((line) => line === `GET ${COMMENT_THREADS_URL}`)).toHaveLength(10)
    expect(h.writes()).toEqual([])
  })

  test("a reply whose thread Google does not return is not_found", async () => {
    const h = await writeFixture({ handlers: [threadsHandler(threadResource(OTHER_THREAD))] })

    const error = await toolError(h.commentModerate.run({ comments: [`${THREAD}.MadeUpReplyId01`] }))

    expect(error.code).toBe("not_found")
    expect(error.message).toContain("Thread")
    expect(h.writes()).toEqual([])
  })

  test("a video Google does not return is not_found", async () => {
    const h = await writeFixture({ handlers: [commentsHandler(topComment(THREAD, "x", { videoId: OTHER_VIDEO }))] })

    const error = await toolError(h.commentModerate.run())

    expect(error.code).toBe("not_found")
    expect(error.message).toContain(OTHER_VIDEO)
    expect(h.writes()).toEqual([])
  })

  test("a label that cannot write is refused before any request", async () => {
    const h = await writeFixture({ credential: READ_ONLY_CREDENTIAL })

    const error = await toolError(h.commentModerate.run())

    expect(error.code).toBe("unauthenticated")
    expect(h.requests).toEqual([])
  })
})

describe("google_youtube_comment_moderate and _reject: the channel's own comments", () => {
  const OWN = topComment(THREAD, "Mine.", { authorChannelId: { value: CHANNEL } })

  test.each([
    ["publish", (h: WriteFixture) => h.commentModerate.run({ moderation: "publish" })],
    ["hold", (h: WriteFixture) => h.commentModerate.run({ moderation: "hold" })],
    ["reject", (h: WriteFixture) => h.commentReject.run()],
  ])("%s of a comment the channel wrote is invalid_argument, naming it, and sends nothing", async (_name, run) => {
    const h = await writeFixture({ handlers: [commentsHandler(OWN)] })

    const error = await toolError(run(h))

    expect(error.code).toBe("invalid_argument")
    expect(error.message).toContain(`"${THREAD}"`)
    expect(error.message).toContain("written by the channel itself")
    expect(error.message).toContain("Nothing was sent")
    expect(h.writes()).toEqual([])
  })

  test.each([
    ["moderate", (h: WriteFixture, comments: string[]) => h.commentModerate.run({ comments })],
    ["reject", (h: WriteFixture, comments: string[]) => h.commentReject.run({ comments })],
  ])("one of the channel's own among others' refuses the whole %s call", async (_name, run) => {
    const h = await writeFixture({ handlers: [commentsHandler(OWN, topComment(OTHER_THREAD, "Theirs."))] })

    const error = await toolError(run(h, [OTHER_THREAD, THREAD]))

    expect(error.code).toBe("invalid_argument")
    expect(error.message).toContain(`"${THREAD}"`)
    expect(error.message).not.toContain(OTHER_THREAD)
    expect(h.writes()).toEqual([])
  })

  test("a held comment the channel wrote is refused too", async () => {
    const own = threadResource("UgxMadeUpHeldId0001", "Mine.")
    own.snippet.topLevelComment.snippet.authorChannelId = { value: CHANNEL }
    const h = await writeFixture({ handlers: [respond(COMMENT_THREADS_URL, { json: { items: [own] } })] })

    const error = await toolError(h.commentModerate.run({ comments: ["UgxMadeUpHeldId0001"] }))

    expect(error.code).toBe("invalid_argument")
    expect(h.writes()).toEqual([])
  })
})

describe("google_youtube_comment_moderate: a call that cannot be", () => {
  test.each([
    ["no comments", { comments: [] }],
    ["51 comments", { comments: Array.from({ length: 51 }, (_, index) => `UgxMadeUp${index}`) }],
    ["a moderation Google has but this tool does not", { moderation: "reject" }],
    ["a comment that is no id", { comments: ["a/b"] }],
  ])("%s is invalid_argument before any request", async (_name, args) => {
    const h = await writeFixture()

    expect((await toolError(h.commentModerate.run(args))).code).toBe("invalid_argument")
    expect(h.requests).toEqual([])
  })
})

describe("google_youtube_comment_moderate: Google's refusals", () => {
  test.each([
    ["invalidModerationStatus", 400, "invalid_argument"],
    ["banWithoutReject", 400, "invalid_argument"],
    ["commentNotFound", 404, "not_found"],
    ["forbidden", 403, "forbidden"],
    ["processingFailure", 400, "upstream_error"],
  ])("a %s answer (%d) is %s", async (reason, status, code) => {
    const h = await writeFixture({ handlers: [moderateHandler(refusal(status, reason, "Google says no."))] })

    const error = await toolError(h.commentModerate.run())

    expect<string>(error.code).toBe(code)
    expect(error.message).toContain("Google says no.")
  })
})
