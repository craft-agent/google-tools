# google-tools

Google tools for coding agents: Sheets, Gmail, Drive and Google Cloud.

It runs in OpenCode, Claude Code, Codex, Grok Build, Antigravity, Hermes Agent
and any other MCP host. The tools need [Node.js](https://nodejs.org/) 24 or
later.

## Install

Install from a release, never from the default branch: only a release tag
carries the built `dist/`. In the commands below, `<version>` is a release's
version (`1.2.3`).

OpenCode takes the package in `opencode.json`:

```json
{
  "plugins": [{ "package": "@craftsamo/google-tools@<version>" }],
  "permissions": [{ "action": "google_*", "resource": "*", "effect": "ask" }]
}
```

The other harnesses install it as a plugin:

```sh
# Claude Code
claude plugin marketplace add craft-agent/plugins
claude plugin install google-tools@craft-agent

# Codex
codex plugin marketplace add craft-agent/plugins
codex plugin add google-tools@craft-agent

# Grok Build
grok plugin install craft-agent/google-tools@v<version> --trust

# Antigravity
agy plugin install https://github.com/craft-agent/google-tools/tree/v<version>

# Hermes Agent installs a commit: <sha> is the one the release tag names
gh api repos/craft-agent/google-tools/commits/v<version> --jq .sha
hermes plugins install craft-agent/google-tools --ref <sha>
hermes plugins enable google-tools
```

[`docs/install.md`](docs/install.md) covers OpenCode V1, pinning Claude Code
and Codex to a release, any other MCP host, and what each harness needs to
know after installing.

## Tools and skills

Each toolset comes with a skill that tells an agent how to use its tools;
[`docs/settings.md`](docs/settings.md#skills-and-toolsets) says which skills
each harness registers.

### Comments (`comments`)

On by default. Reads the comment threads of a spreadsheet or another Drive
file, adds comments and replies, resolves and reopens threads, and edits and
deletes the account's own comments.

| Tool                     | What it does                                                                                                             | Class             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| `google_comments_read`   | the comment threads of one file with their replies; in a spreadsheet, the cell of each, and `ranges` limits them to some | read              |
| `google_comments_add`    | add a comment, or a reply to a thread; in a spreadsheet on one cell, and a thread may be assigned                        | administrative    |
| `google_comments_status` | resolve or reopen a thread                                                                                               | idempotent change |
| `google_comments_edit`   | replace the text of the account's own comment or reply                                                                   | overwrite         |
| `google_comments_delete` | delete the account's own comment with every reply in it, or one reply                                                    | administrative    |

The toolset asks for `spreadsheets.readonly` and `drive.readonly` to read and
`spreadsheets` and `drive.file` to write; `--read-only` leaves the write scopes
out. A spreadsheet's comments are its own, anchored to one cell. On any other
file a comment is not anchored, and `drive.file` reaches only the files these
tools created or a person opened with them: Google refuses a write to any
other, and the tool reports it as `forbidden`. Adding is administrative: an
assignee and every address a text mentions (`+name@example.com`) is emailed by
Google, mail cannot be taken back, and the prompt lists them first. An edit
that would mention a new address is refused, so an edit emails nobody. Google
keeps no deleted comment, and a deleted thread takes its replies with it. Only
the account's own comments are edited or deleted. A spreadsheet's change counts
only when Google reports it saved; otherwise the tool says it may or may not
have been made. Comments on files these tools did not create, anchoring a
comment outside a spreadsheet and assigning one there are not offered.

### Cloud Run (`run`)

Off by default. Reads a project's Cloud Run services and jobs, deploys them
from the project's own images, splits traffic, runs and cancels jobs, and
deletes revisions, services and jobs.

| Tool                          | What it does                                                                                                                                                                                                                | Class          |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `google_run_read`             | `services`, `service`: services with their traffic and settings. `revisions`, `revision`. `jobs`, `job`, `executions`, `execution`, `tasks`: jobs and their runs. `iam`: a service's or job's policy. `operation`: a change | read           |
| `google_run_service_deploy`   | deploy an image to a service, creating it when there is none                                                                                                                                                                | overwrite      |
| `google_run_traffic_set`      | replace a service's traffic split between its revisions and the latest, with tags                                                                                                                                           | overwrite      |
| `google_run_job_deploy`       | deploy an image to a job, creating it when there is none                                                                                                                                                                    | overwrite      |
| `google_run_job_run`          | start an execution of a job, with overrides of plain variables, args, task count and timeout for that run                                                                                                                   | add            |
| `google_run_execution_cancel` | cancel an execution that is still running                                                                                                                                                                                   | overwrite      |
| `google_run_revision_delete`  | delete a revision that no traffic or tag reaches                                                                                                                                                                            | administrative |
| `google_run_service_delete`   | delete a service with every revision                                                                                                                                                                                        | administrative |
| `google_run_job_delete`       | delete a job with its executions                                                                                                                                                                                            | administrative |

The toolset asks for `run.readonly` to read and `run` to write; `--read-only`
asks only for `run.readonly`, and `cloud-platform` is never asked. Every call
names its `project` and `region`, with no default. An image must sit in the
project's own Artifact Registry or Container Registry; any other is refused
before anyone is asked, and a
[grant](docs/permissions.md#writes-no-one-is-there-to-approve) over a deploy can
bound the image's repository path (`image`, a `prefix` such as
`asia-northeast1-docker.pkg.dev/my-proj/apps/api`). A deploy changes only the
image and the settings its arguments name, on one container, and sends the
rest of the service or job back as Google gave it; a new one takes Google's
defaults, so invoking a service needs IAM. Environment values are never
returned or shown: variables come back by name and kind, and one that
references a secret is never set, removed or overridden. Writes wait up to two
minutes for Google's operation and return it when it is still running; a job
run returns once the execution has started. A revision that traffic or a tag
still reaches is not deleted. Changing IAM or public access, the service
account, ingress, network, secrets and volumes, building from source and
deleting an execution are not offered.

`revisions` and `revision` return images already resolved to digests:
`images[].image` and `digest` are the same `…@sha256:…` reference, not the tag
deployed. A project that does not exist or whose Cloud Run Admin API is off
is `forbidden`; a region that does not exist is `upstream_error`, with
Google's reason (such as `Unsupported region …`) in the message. `not_found`
means a service, job, revision, execution or operation does not exist.

### YouTube (`youtube`)

Off by default. Reads public YouTube, a video's caption tracks and, for the
channel a label was logged in for, its own uploads and analytics; edits,
publishes, uploads and captions the channel's own videos; answers and
moderates their comments; manages the channel's playlists; and changes the
channel's settings and watermark.

| Tool                              | What it does                                                                                                                                                                                                                                                                                   | Class          |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `google_youtube_read`             | `search`: videos, channels or playlists. `videos`, `channels`: by id, handle or address. `playlist`: a playlist and its items. `comments`: a video's threads or a thread's replies. `my_channel`, `my_videos`: the channel and its uploads. `captions`: a video's tracks. `analytics`: reports | read           |
| `google_youtube_video_upload`     | uploads a video from `upload_dirs`, always private                                                                                                                                                                                                                                             | add            |
| `google_youtube_caption_add`      | adds a caption track from a file that carries its timings                                                                                                                                                                                                                                      | add            |
| `google_youtube_video_edit`       | changes a video's title, description, tags, category, languages, license, embedding, flags and localizations                                                                                                                                                                                   | overwrite      |
| `google_youtube_thumbnail_set`    | sets a video's custom thumbnail from a JPEG or PNG                                                                                                                                                                                                                                             | overwrite      |
| `google_youtube_caption_update`   | replaces a caption track's file or changes whether it is a draft                                                                                                                                                                                                                               | overwrite      |
| `google_youtube_privacy_set`      | makes a video or a playlist private, unlisted or public, or schedules a video                                                                                                                                                                                                                  | administrative |
| `google_youtube_comment_reply`    | replies as the channel to a comment thread on one of its videos                                                                                                                                                                                                                                | add            |
| `google_youtube_comment_moderate` | publishes comments or holds them for review                                                                                                                                                                                                                                                    | overwrite      |
| `google_youtube_comment_reject`   | rejects comments for good, optionally banning their authors                                                                                                                                                                                                                                    | administrative |
| `google_youtube_playlist_create`  | creates a playlist, always private                                                                                                                                                                                                                                                             | add            |
| `google_youtube_playlist_edit`    | changes a playlist's title, description, default language and localizations                                                                                                                                                                                                                    | overwrite      |
| `google_youtube_playlist_add`     | adds a video to a playlist, at a position and with a note                                                                                                                                                                                                                                      | add            |
| `google_youtube_playlist_move`    | moves a playlist entry to another position                                                                                                                                                                                                                                                     | idempotent     |
| `google_youtube_playlist_remove`  | takes an entry out of a playlist; the video stays                                                                                                                                                                                                                                              | overwrite      |
| `google_youtube_channel_edit`     | changes the channel's description, keywords, country, default language and trailer                                                                                                                                                                                                             | overwrite      |
| `google_youtube_watermark_set`    | sets the watermark shown on every video from a JPEG or PNG                                                                                                                                                                                                                                     | overwrite      |
| `google_youtube_watermark_remove` | removes the watermark                                                                                                                                                                                                                                                                          | overwrite      |

The writes reach the channel's own videos, comments, playlists and trailer
only; another channel's is refused before anything is sent, and so is the
uploads playlist. Replies go only to threads on the channel's own videos, and
a rejected comment cannot be published again. A playlist is created private
and, like a video, made unlisted or public with `google_youtube_privacy_set`. An upload always goes up private, since
Google makes a video sent without a privacy public, and
`google_youtube_privacy_set` publishes it once the person has seen it; it is
administrative, so it asks every time. Files come from `upload_dirs` and are
pinned to what the prompt showed; a file under `encrypt_dirs` is refused,
since YouTube would hold only ciphertext. A video is at most 2 GiB, or what
`youtube_upload_max_gib` sets; uploads come from a bucket of their own, 100 a
day by default. Nothing deletes a video, a caption track, a comment or a
playlist; marking spam and the whole channel's made-for-kids setting are not
offered, and the channel's name, handle, picture, banner, links, home tab
and translations stay with YouTube Studio.

The toolset asks for `youtube.readonly` and `yt-analytics.readonly` to read
and `youtube.force-ssl` to write. Google serves comments and caption tracks
only to `youtube.force-ssl`, so a label logged in with `--read-only` cannot
read them. A consent picks one channel (a brand account's on Google's
chooser), so log in a label per channel; an account with no channel reads
public YouTube only. Enable the YouTube Data API v3 and the YouTube Analytics
API in the client's Cloud project. Google counts quota per Cloud project and
Pacific day, about 100 searches and 10,000 units for everything else, shared
with whatever else uses the project; the tools do not count it, and a spent
quota is `rate_limited` until midnight Pacific time. Transcripts and
downloads of other channels' videos and settings only YouTube Studio changes
are not offered.

### Grants (`grants`)

Off by default. Delegates bounded writes for jobs where no person can answer;
see [Writes no one is there to approve](docs/permissions.md#writes-no-one-is-there-to-approve).

| Tool                  | What it does                                             | Class          |
| --------------------- | -------------------------------------------------------- | -------------- |
| `google_grant_create` | ask a person to delegate one tool's writes within limits | administrative |
| `google_grant_read`   | list grants and their use, or read the usage log         | read           |
| `google_grant_revoke` | remove a grant so no more calls run under it             | overwrite      |

## Google accounts

The tools call Google's APIs as you, through an OAuth client you create in a
Google Cloud project of your own; the package ships none.

1. In the [Google Cloud console](https://console.cloud.google.com/), create a
   project or pick one, and enable the API of each toolset you will use
   (APIs & Services → Library: Google Sheets API, Gmail API, Google Drive
   API, Cloud Run Admin API, YouTube Data API v3, YouTube Analytics API and
   so on).
2. Open Google Auth Platform. Under **Branding**, give the app a name and your
   address. Under **Audience**, choose **External** for a personal account
   (**Internal** for a Workspace organization's own users) and, for External,
   press **Publish app** so its status is **In production**. A client left in
   **Testing** gets refresh tokens that stop working 7 days after you log in.
3. Under **Clients**, create a client of type **Desktop app** and download
   its JSON file.

Your own use, or that of fewer than 100 people you know, needs no
verification by Google, even for the restricted scopes of Gmail and Drive.
Logging in then shows a "Google hasn't verified this app" screen; choose
**Advanced** and continue to your app.

A label names one Google account, `default` unless you name another; a call
picks one with its `account` argument, which may be left out while there is
only one. The package's `login` command takes the client's JSON file, the
label and the toolsets the label is for, opens your browser, and asks Google
only for the scopes of those toolsets (`--read-only`: only their read
scopes), plus your address (`openid` and `email`), which the label records.
To add a toolset to a label later, log in again with the whole list;
Desktop clients cannot add scopes to a consent. One label may hold Workspace
and Cloud scopes together, but a label per use (one for mail and files, one
for Cloud) keeps a leaked token from reaching both. Labels logged in with
the same client for the same account still share one grant at Google:
revoking any of their tokens logs all of them out. `remove` deletes a
label's state and revokes its token at Google, unless another label shares
the grant; then the token stays valid until the last of those labels is
removed, and `remove --revoke` revokes it anyway and logs them out too.

Each label keeps its state in its own directory,
`<state root>/accounts/<label>/` (mode 700), under the `state_dir`
[setting](docs/settings.md): by default `$XDG_STATE_HOME/google-tools`, else
`~/.local/state/google-tools`. A label's credential is one JSON object (the
refresh token, the OAuth client it belongs to, the granted scopes and the
account's address). It comes from `GOOGLE_TOOLS_CREDENTIALS_<LABEL>`
(`GOOGLE_TOOLS_CREDENTIALS_DEFAULT` for `default`) when that is set, else
from `credentials.json` (mode 600), which `login` writes in the label's
directory; to keep it in a keychain instead, store that file's content in the
variable and delete the file. Never pass a token as an argument. Codex
forwards no variable whose name depends on a label, so use the file there.

## Documentation

| Document                           | What it covers                                                                |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| [Install](docs/install.md)         | every harness's install steps and what to know after installing               |
| [Settings](docs/settings.md)       | the settings, their flags and variables, and where each harness reads them    |
| [Permissions](docs/permissions.md) | which calls each harness asks about, and grants for writes no one can approve |
| [Development](docs/development.md) | adding a tool, declaring its options, and the repository's layout             |
| [Conventions](docs/conventions.md) | how the tools are named and how they behave                                   |
| [Releasing](RELEASING.md)          | how a release is made                                                         |
| [Contributing](CONTRIBUTING.md)    | how to propose a change and get it merged                                     |

## License

[AGPL-3.0 with Commons Clause](LICENSE)
