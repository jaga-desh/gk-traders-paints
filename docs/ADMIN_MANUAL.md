# Admin Manual

## Login

Open `http://localhost:5173/admin/login` and sign in with the username and password provisioned by the project owner. Usernames are normalized to lowercase. Contact email is optional. Passwords are never shown in admin lists or logs.

**Live identity status:** the existing admin is assigned username `gk_admin`; its original password and role were preserved. A read-only aggregate shows one active admin and one active owner account, and the audit log records first-owner provisioning. Password authentication still requires supervised local verification. Do not reset or share either password.

## Dashboard and modules

- **Overview:** database-backed catalogue, enquiry, inventory, booking/loyalty availability and recent audit metrics. Missing data sources display as not configured.
- **Products, categories, brands, colours, palettes and offers:** browse, search, filter and use the actions allowed by the signed-in role.
- **Blog guides:** create and edit unpublished drafts. Publishing requires complete content and a publication date. Public reads use `is_published` and a non-future `published_at` value.
- **Enquiries and customers:** review persisted records and use the actions available to your role.
- **Inventory:** configure a verified opening quantity before recording adjustments; each adjustment has an actor and history.
- **Media:** upload supported files through the protected workflow. Confirm association/status in the UI before assuming the file is publicly linked.
- **Staff:** create accounts with unique usernames; top-level roles are restricted to the owner/super-admin policy. Role/status/password changes revoke active sessions.
- **Business settings:** update only confirmed store details. Do not add an email, map or WhatsApp contact without verification.
- **Audit history:** review recorded admin changes. Passwords and password hashes must never be copied into support notes.

See the [admin dashboard guide](ADMIN_DASHBOARD_GUIDE.md) and [owner/admin user guide](ADMIN_USER_GUIDE.md) for current module limits.

## Security guidance

- Keep admin access private and use a unique strong password.
- Sign out on shared devices. Role, status and password changes revoke sessions.
- Do not put credentials in chat, screenshots, source files or reports.
- Do not use public self-registration; owner provisioning is local and one-time.
- The API enforces permissions independently of the frontend. Do not bypass it with direct SQL or broad database grants.

## Data and empty states

The dashboard reflects real database records. Do not insert demonstration products, offers or customer enquiries into the client database. Use the isolated test schema or clearly labeled fixtures for demonstrations. Published guides/offers and inventory indicators appear only after real verified data is entered.


## Cloud access

TiDB Cloud is a separate installation. Use the [owner guide](FIRST_OWNER_PROVISIONING_GUIDE.md) for private setup. The cloud administrator must be created through the authorized cloud owner session. Local login credentials were never uploaded. Store images and PDFs through the protected upload controls. Check the saved record and its publication status before sharing it.


## Local blog publishing

The original local runtime has SELECT only on blog_posts. Demonstrate the public guide list locally. Blog creation and publishing were verified in the isolated cloud schema. Local permissions have been preserved.
