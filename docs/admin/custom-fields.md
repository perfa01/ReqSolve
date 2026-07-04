# Custom fields

Settings → **Custom fields**. Capture extra information on tickets beyond the built-in fields.

<div class="screenshot"><span><strong>Screenshot:</strong> the custom fields manager.</span></div>

## Defining a field

Each custom field has:

- **Label** — the field name agents/visitors see (ReqSolve derives a stable key from it).
- **Type** — Text, Long text, Number, Dropdown, or Checkbox.
- **Options** — for Dropdown fields, the list of choices (comma-separated).
- **Required** — whether a value must be provided.
- **Show on form** — also display the field on the New Request form and the public
  [web form](/admin/web-form).
- **Active** — show or hide the field without deleting it (existing values are kept).

## Where they appear

Fields appear in a **Details** panel on the ticket (agents can edit values), on the New Request
form, and — if "show on form" — on the public web form. Submitted values are validated against
the definition (e.g. only valid dropdown options are stored).

::: tip
Deleting a field hides it everywhere; values already stored on tickets are retained but no
longer shown. Disable instead of delete if you might need it again.
:::
