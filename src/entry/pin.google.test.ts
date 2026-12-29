import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { ToolSpec } from "../core"
import { googleCommentsDelete } from "../core/comments/delete"
import { THREAD_ID } from "../core/comments/read.testing"
import { DRAFT_ID } from "../core/gmail/draft.testing"
import { googleGmailDraftDelete } from "../core/gmail/draft-delete"
import { cleanUp, freshTokens } from "../core/gmail/read.testing"
import { googleGmailSend } from "../core/gmail/send"
import { CREDENTIAL } from "../core/google/client.fixtures"
import { loginScopes, TOOLSET_SCOPES } from "../core/google/scopes"
import { googleRunServiceDeploy } from "../core/run/deploy"
import { PLACE } from "../core/run/read.testing"
import { googleRunTrafficSet } from "../core/run/traffic"
import { OWN_IMAGE } from "../core/run/write.testing"
import { fixture, SPREADSHEET_ID } from "../core/sheets/read.testing"
import { googleYoutubeCommentModerate } from "../core/youtube/comment-moderate"
import { googleYoutubeCommentReject } from "../core/youtube/comment-reject"
import { googleYoutubePrivacySet } from "../core/youtube/privacy"
import { VIDEO } from "../core/youtube/read.testing"
import { ALL_TOOLS } from "../tools"
import { approvalOf } from "./pin"

beforeEach(freshTokens)
afterEach(cleanUp)

describe("a tool whose arguments do not say what it acts on", () => {
  const CREDENTIAL_FOR_ALL = { ...CREDENTIAL, scopes: loginScopes(Object.keys(TOOLSET_SCOPES), false) }
  const SERVICE = { ...PLACE, service: "api" }

  /** One call of each tool that needs its description. A new mail reads nothing, so the send is of a draft. */
  const CALLS: [string, ToolSpec, object][] = [
    ["a draft to send", googleGmailSend, { draft_id: DRAFT_ID }],
    ["a draft to delete", googleGmailDraftDelete, { draft_id: DRAFT_ID }],
    ["a file's comment", googleCommentsDelete, { file: SPREADSHEET_ID, comment_id: THREAD_ID }],
    ["a video's privacy", googleYoutubePrivacySet, { video: VIDEO, privacy: "public" }],
    ["comments to publish", googleYoutubeCommentModerate, { comments: [THREAD_ID], moderation: "publish" }],
    ["comments to reject", googleYoutubeCommentReject, { comments: [THREAD_ID] }],
    ["a deploy", googleRunServiceDeploy, { ...SERVICE, image: OWN_IMAGE }],
    ["a traffic split", googleRunTrafficSet, { ...SERVICE, traffic: [{ latest: true, percent: 100 }] }],
  ]

  test("is one of these", () => {
    const needing = ALL_TOOLS.filter((spec) => spec.needsDescription).map(({ id }) => id)
    expect(CALLS.map(([, { id }]) => id).sort()).toEqual(needing.sort())
  })

  test.each(CALLS)("is refused while Google cannot be read, and no one is asked: %s", async (_what, spec, args) => {
    const h = await fixture(
      [{ method: "GET", url: /./, reply: { status: 503, text: "down for maintenance" } }],
      CREDENTIAL_FOR_ALL,
    )
    const approval = await approvalOf(spec, args, h.ctx)
    expect(approval.refused?.code).toBe("upstream_error")
    expect(approval.resources).toBeUndefined()
    expect(h.calls().map(({ method }) => method)).toContain("GET")
    expect(h.calls().filter(({ method }) => method !== "GET")).toEqual([])
  })
})
