# Management experience

The `/manage` page retains its four existing areas and API contracts. Collections start as compact cards. Editing and provenance open inside the selected card; thirty editing forms no longer appear on arrival. Backup/import tools are disclosed separately, and the studio's backup/source/discovery/entity panels mount only after **备份与维护** first opens. Folding that group preserves mounted state.

Library and job reads are independent, abortable and guarded against stale responses. A failed jobs endpoint cannot block the library. Empty, loading and failed states are distinct, with targeted retry controls. Late provenance responses cannot replace a newer inspected record. Invalid source URLs and invalid dates no longer crash the card or become unsafe links.

Edits remain explicit saves. In-memory drafts survive folding, switching tabs and paging within the mounted manager. They are not persisted through reload or sign-out. Fresh metadata rebases untouched fields while retaining changed fields. The update request includes only changed title/tags/notes; editing notes does not freeze an untouched generated title or overwrite a newer title. Client and server share the same pure Unicode title parser, with server errors still returned as HTTP 400. A successful write followed by a failed read remains acknowledged; recovery retries the read instead of replaying the write. Trash actions expose the existing reverse operation as undo.

The authenticated page keys the manager by user ID, preventing client state from being reused across account changes. No database migration or historical record rewrite is part of this change. Import/restore mapping, provenance restoration and backup file formats remain unchanged.

Run `npm run verify:management` for fixture-only browser coverage at 320, 390 and 1280 pixels, light/dark screenshots, inline editing/provenance, retry, undo, lazy maintenance, overflow and minimum control sizes. `tests/management-experience.test.ts` additionally covers rapid submits, stale reads, draft retention, Unicode limits and committed-write/read-failure recovery. Physical iPhone/Safari testing remains outstanding.
