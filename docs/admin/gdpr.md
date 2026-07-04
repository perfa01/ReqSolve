# Data & privacy (GDPR)

Settings → **Data & privacy**. Tools for data retention and for handling individual subject
requests (export and erasure).

<div class="screenshot"><span><strong>Screenshot:</strong> the Data & privacy settings.</span></div>

## Retention

Set a **retention period (days)** to automatically delete closed tickets older than that age
(their timeline events **and the attached files in storage** are removed too). Set **0** to keep
everything indefinitely. Retention runs on the periodic background sweep.

## Subject access & erasure

Look up a requester by name or email, then:

- **Export** — download everything ReqSolve holds about that person (their directory record,
  tickets, every timeline event, and attachment metadata) as a JSON file, for a subject-access
  request. After an erasure the export reflects the redacted state.
- **Erase** — anonymize the requester. In one step ReqSolve scrubs their personal data everywhere it
  lives: the directory record, the denormalized name/email on their tickets, the **ticket subject**,
  the **message bodies** of the emails they sent (and any remaining mention of their email address),
  the **search embedding** (so the content is no longer semantically searchable), and the **files
  they attached** (deleted from storage). This follows their messages and files even onto tickets
  they were **merged into**. The tickets themselves are kept — anonymized — for history and stats.
  This is permanent.

<div class="ai-note"><strong>Erasure can't be undone.</strong> ReqSolve asks you to confirm, and reports how many tickets were scrubbed.</div>

::: warning System Admin only
Export and erasure span a person's records across **all** departments, so they're restricted to
a **System Admin** — a Department Admin can't use them to reach data outside their departments.
Deleting a requester from the directory is System-Admin-only for the same reason, and it now
**erases their personal data first** (the same scrub as **Erase**) before removing the directory
entry. See [Department isolation](/admin/department-isolation).
:::
