# Google accounts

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
[setting](settings.md): by default `$XDG_STATE_HOME/google-tools`, else
`~/.local/state/google-tools`. A label's credential is one JSON object (the
refresh token, the OAuth client it belongs to, the granted scopes and the
account's address). It comes from `GOOGLE_TOOLS_CREDENTIALS_<LABEL>`
(`GOOGLE_TOOLS_CREDENTIALS_DEFAULT` for `default`) when that is set, else
from `credentials.json` (mode 600), which `login` writes in the label's
directory; to keep it in a keychain instead, store that file's content in the
variable and delete the file. Never pass a token as an argument. Codex
forwards no variable whose name depends on a label, so use the file there.
