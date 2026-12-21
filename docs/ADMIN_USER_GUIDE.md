# Owner and administrator user guide

## Sign in

1. Open `http://localhost:5173/admin/login`.
2. Enter the assigned username and password privately in the local browser.
3. Use the workspace only from a trusted device. The server enforces role permissions and expires sessions after the configured interval.
4. Choose **Sign out** when finished. The server revokes the current session.

The live database currently has one active owner-role account and one active administrator-role account. Their presence is verified from role/status aggregates; passwords were not read or exposed. Successful live password authentication still needs supervised owner/operator verification.

## Dashboard and daily work

Use **Overview** for database-backed product, category, brand, colour, offer and enquiry statistics, current recorded inventory indicators, and recent audit activity. A dash means the related data source is not configured; it does not mean the count is zero. No demonstration business statistics are inserted.

Use the sidebar to open catalogue, enquiries, inventory, business settings, staff and audit modules. Search, status filters and pagination are available on the supported list pages. Open a row's edit action, review the current values and save. Inventory adjustments require a reason and do not infer an opening quantity when stock is unknown.

## Password and account safety

Use **My profile** to change your own password by entering the current password and new password in the protected form. Do not send passwords through chat, email, command-line arguments or screenshots. Role/status changes require an authorized account and revoke the affected account's sessions. Preserve the existing administrator account.

## Current unavailable areas

Booking and loyalty records are not present in the active MariaDB schema, so booking scheduling and loyalty point management are not available on this database. Homepage banner management, CSV enquiry export, and complete media association for every content type are also not enabled. Do not try to create real customer records as a workaround. See [the dashboard guide](ADMIN_DASHBOARD_GUIDE.md) and [completion report](ADMIN_DASHBOARD_COMPLETION_REPORT.md).
