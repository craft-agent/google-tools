# Tools and skills

Every tool the package registers, by toolset. Each toolset comes with a skill
that tells an agent how to use its tools;
[`settings.md`](settings.md#skills-and-toolsets) says which skills each harness
registers.

## Account (`account`)

On by default. Shows which Google accounts are set up and what each can reach.

| Tool                  | What it does                                                                                                                                                                 | Class |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `google_account_read` | `list`: each account's credential source, address, scopes, toolsets and problem. `check`: refresh the token and ask Google whose account it is, against the address recorded | read  |

`list` reads local state and never contacts Google. Neither method returns a
token, a client secret or a client id. When a credential needs a person, the
result carries the one command to run.

## Sheets (`sheets`)

On by default. Finds, reads and writes Google spreadsheets: their values,
formatting, structure and protections.
The `format` read also returns rich-text runs as `text` and styles, in
`transform`'s `rich_text` shape with a UTF-16 `start` index added. Only styled
text within a cell's first 2,000 characters is returned; `runs_clipped: true`
marks a run cut or dropped by that budget.

| Tool                        | What it does                                                                                                                                                                                                                                                                                                                                          | Class             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `google_sheets_read`        | `list`: spreadsheets by name. `view`: a spreadsheet's tabs. `values`: cells of A1 ranges. `snapshot`: a tab or block exported as a PDF and rendered to PNG files. `format`: cell formats and sizes. `structure`: merges, groups, tables, rules, filters, views, charts and protections (and pivots on request). `metadata`: developer metadata by key | read              |
| `google_sheets_create`      | create a spreadsheet, with named tabs if asked                                                                                                                                                                                                                                                                                                        | add               |
| `google_sheets_tab_add`     | add a tab to a spreadsheet                                                                                                                                                                                                                                                                                                                            | add               |
| `google_sheets_append`      | add rows below a range's data, or to a native table                                                                                                                                                                                                                                                                                                   | add               |
| `google_sheets_edit`        | overwrite the cells of A1 ranges                                                                                                                                                                                                                                                                                                                      | overwrite         |
| `google_sheets_clear`       | empty the values of A1 ranges                                                                                                                                                                                                                                                                                                                         | overwrite         |
| `google_sheets_format`      | cell formats, borders, sizes, hide, group, unmerge, freeze, tab colour, visibility, position and gridlines                                                                                                                                                                                                                                            | idempotent change |
| `google_sheets_add`         | insert rows and columns, duplicate a tab, add a table, conditional rule, validation, filter, filter view, chart, pivot or developer metadata                                                                                                                                                                                                          | add               |
| `google_sheets_restructure` | delete or move rows and columns, merge, delete or rename tabs, rename the spreadsheet, set its locale and time zone, change or delete tables, rules, validation, filters, views, charts, pivots and metadata                                                                                                                                          | administrative    |
| `google_sheets_transform`   | sort, find and replace, copy, cut, dedupe, trim, split text, autofill, notes, rich text                                                                                                                                                                                                                                                               | administrative    |
| `google_sheets_protect`     | add, change or delete protected ranges                                                                                                                                                                                                                                                                                                                | administrative    |

The toolset asks for `spreadsheets.readonly` and `drive.metadata.readonly` to
read, and `spreadsheets` to write; `--read-only` leaves the write scope out.
A `snapshot` goes through Google's export, which takes the drive toolset's
read scope, so a label that takes snapshots is logged in with the drive
toolset too.
`format`, `add`, `restructure`, `transform` and `protect` take a list of
`operations`, each an `op` from the tool's own vocabulary, sent as one
`spreadsheets.batchUpdate`, so all of them land or none does.
`edit`, `clear`, `restructure` and `transform` take `expect`: up to 200
cells and the values they must show now, or a cell and the developer-metadata
key (and value) its row must carry, so a row is found by its mark wherever
sorting moved it. If any differs the call writes nothing and fails as `stale`,
naming the cells. These four return `before`, the replaced cells, to give back
to `edit` as an undo. `protect` lists every editor each protection leaves.
Named ranges as ranges, slicers, banded ranges and data sources are not
offered.

## Gmail (`gmail`)

On by default. Finds and reads mail, sends it, keeps drafts, and keeps the
mailbox in order with labels and the trash.

| Tool                        | What it does                                                                                                                                                                                             | Class             |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `google_gmail_read`         | `search`: messages by Gmail query. `message`, `thread`: their text and attachment lists. `labels`: the labels. `drafts`, `draft`: drafts. `attachment`: save one attachment under the download directory | read              |
| `google_gmail_send`         | send a new mail or a reply, or an existing draft by `draft_id`                                                                                                                                           | administrative    |
| `google_gmail_draft_create` | keep a new mail as a draft                                                                                                                                                                               | add               |
| `google_gmail_draft_edit`   | replace the whole message of a draft                                                                                                                                                                     | overwrite         |
| `google_gmail_draft_delete` | delete a draft for good                                                                                                                                                                                  | administrative    |
| `google_gmail_label`        | add and remove labels on messages or threads (archive, mark read, star), or take mail out of the trash                                                                                                   | idempotent change |
| `google_gmail_label_create` | create a label, with colours if asked                                                                                                                                                                    | add               |
| `google_gmail_trash`        | move messages or threads to the trash                                                                                                                                                                    | overwrite         |

The toolset asks for `gmail.readonly` to read, and `gmail.send`,
`gmail.compose` and `gmail.modify` to write; `--read-only` asks only for
`gmail.readonly`. Sending is administrative: it asks every time, and its
prompt names every recipient, blind copies included. A
[grant](permissions.md#writes-no-one-is-there-to-approve) over
`google_gmail_send` can bound the number of recipients, whether a mail may go
outside the account's own domain, and whether it may carry attachments.
Attachments are read only from the directories of the `upload_dirs`
[setting](settings.md), empty by default, so none can be attached until a
person names one. Bodies are clipped (20,000 characters for a message, 60,000
for a thread) and the result says so. Permanent deletion, filters, forwarding
and mailbox settings are not offered.

## Drive (`drive`)

On by default. Finds, reads, downloads and exports files, shows who can reach
a file, uploads files from the machine, and keeps in order what the tools made:
folders, copies, names, places and the trash.

| Tool                         | What it does                                                                                                                                                                                     | Class             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| `google_drive_read`          | `search`: files by words or a Drive query. `file`: one file with who can reach it. `drives`: the shared drives. `download`: save a file, or a Google file exported, under the download directory | read              |
| `google_drive_upload`        | upload one file from an upload directory to My Drive or a folder only the account reaches                                                                                                        | add               |
| `google_drive_folder_create` | create a folder                                                                                                                                                                                  | add               |
| `google_drive_copy`          | copy one file                                                                                                                                                                                    | add               |
| `google_drive_rename`        | give a file or folder a new name                                                                                                                                                                 | idempotent change |
| `google_drive_move`          | move a file or folder to another folder                                                                                                                                                          | idempotent change |
| `google_drive_trash`         | move files or folders to the trash                                                                                                                                                               | overwrite         |
| `google_drive_restore`       | take files or folders out of the trash                                                                                                                                                           | idempotent change |

The toolset asks for `drive.readonly` to read and `drive.file` to write;
`--read-only` asks only for `drive.readonly`. `drive.file` reaches only the
files and folders these tools created, or a person opened with them: Google
refuses a write to any other, and the tool reports it as `forbidden`.
Nothing is put into or taken out of a shared place: the destination of an
upload, a new folder, a copy or a move must be a folder the account owns and
no one else reaches (not in a shared drive, no permission beyond the owner's),
since an item put in a folder takes its permissions, and an item in a shared
folder or shared drive is not moved out. Uploads are read only from the
directories of the `upload_dirs` [setting](settings.md), empty by default.
A file under a directory of `encrypt_dirs` goes up only encrypted with
[age](https://github.com/FiloSottile/age) to the public keys of
`age_recipients` (age must be installed), named `.age`; the package holds no
secret key and never decrypts. Downloads are saved up to 2 GiB; a Google
Docs, Sheets, Slides, Drawings or Apps Script file is exported (Google exports
up to 10 MB, and not Vids). Trashed items are deleted by Drive after 30 days;
`google_drive_restore` undoes it. Changing who can reach a file, deleting for
good, revisions and managing shared drives are not offered.
