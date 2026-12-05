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

Each toolset comes with a skill that tells an agent how to use its tools.

| Toolset    | Covers                                                                                        |
| ---------- | --------------------------------------------------------------------------------------------- |
| `account`  | which Google accounts are set up and what each can reach                                      |
| `sheets`   | finding, reading and writing spreadsheets: values, formatting, structure and protections      |
| `gmail`    | finding and reading mail, sending it, drafts, labels and the trash                            |
| `drive`    | finding, downloading, exporting and uploading files; folders, copies, names, places and trash |
| `comments` | reading, adding, resolving and editing comments on spreadsheets and Drive files               |
| `run`      | Cloud Run services and jobs: reads, deploys, traffic splits; off by default                   |
| `youtube`  | public YouTube and the channel's own videos, comments, playlists; off by default              |
| `grants`   | delegating bounded writes for jobs where no person can answer; off by default                 |

[`docs/tools.md`](docs/tools.md) lists every tool with what it does and its
write class.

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
| [Tools](docs/tools.md)             | every tool, by toolset, with what it does and its write class                 |
| [Settings](docs/settings.md)       | the settings, their flags and variables, and where each harness reads them    |
| [Permissions](docs/permissions.md) | which calls each harness asks about, and grants for writes no one can approve |
| [Development](docs/development.md) | adding a tool, declaring its options, and the repository's layout             |
| [Conventions](docs/conventions.md) | how the tools are named and how they behave                                   |
| [Releasing](RELEASING.md)          | how a release is made                                                         |
| [Contributing](CONTRIBUTING.md)    | how to propose a change and get it merged                                     |

## License

[AGPL-3.0 with Commons Clause](LICENSE)
