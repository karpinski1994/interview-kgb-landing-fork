# Locally Managed Brevo Double Opt-In Email Templates

The HTML for InterviewKGB's Double Opt-In (DOI) confirmation emails is version-controlled in this repository:

| Template target | Local HTML source | Environment variable | Brevo list |
|---|---|---|---|
| `free-beta` *(default)* | `emails/early-access-confirmation.html` | `BREVO_DOI_TEMPLATE_ID` | List `3` (`BREVO_WISHLIST_LIST_ID`) |
| `paid-early-access` | `emails/paid-early-access-confirmation.html` | `BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID` | List `4` (`BREVO_PAID_EARLY_ACCESS_LIST_ID`) |

Git is the single source of truth. Do **not** edit these templates manually in Brevo's visual editor—sync changes through the API script instead so local code and Brevo never drift.

## Prerequisites & Sender Configuration

1. In Brevo, verify your sending domain (SPF/DKIM) and create an active, verified sender under **Senders, Domains & Dedicated IPs -> Senders**.
2. Ensure your `BREVO_API_KEY` has permissions for **Transactional Email / SMTP Templates** and **Contacts**.
3. Set these server-side environment variables in `.env.local` (never commit `.env.local`):

```dotenv
BREVO_API_KEY=xkeysib-...
BREVO_SENDER_EMAIL=hello@interviewkgb.com
BREVO_SENDER_NAME=InterviewKGB
BREVO_WISHLIST_LIST_ID=3
BREVO_PAID_EARLY_ACCESS_LIST_ID=4
BREVO_SUCCESS_URL=https://interviewkgb.com/confirmation-success
```

## Sync Commands

### 1. Free Founding Beta template (existing default)

```bash
npm run brevo:sync-template
```

- Reads `emails/early-access-confirmation.html`.
- Creates a new template when `BREVO_DOI_TEMPLATE_ID` is unset, or updates `BREVO_DOI_TEMPLATE_ID` in place when set.
- Verifies `isActive === true` and `doiTemplate === true` via `GET /v3/smtp/templates/{id}`.

### 2. Paid Early Access template (independent)

```bash
npm run brevo:sync-template -- --template paid-early-access
```

- Reads `emails/paid-early-access-confirmation.html`.
- Reads **only** `BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID`—never falls back to `BREVO_DOI_TEMPLATE_ID` and refuses to run if both env vars share the same numeric ID.
- When `BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID` is unset, creates a new Brevo template via `POST /v3/smtp/templates`, verifies `isActive === true` and `doiTemplate === true`, and prints the assigned numeric template ID without modifying `.env.local`.
- Copy the returned ID into `.env.local` and Vercel Project Settings -> Environment Variables as `BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID=<id>`.
- Re-running the same command after future HTML edits updates the Paid Early Access template in place via `PUT /v3/smtp/templates/{id}`.
