# First-owner provisioning guide

**Live first-owner setup is recorded; supervised password authentication remains pending**

## Current inputs

The first-owner CLI requests:

- Owner display name.
- Username, 4–32 ASCII letters, digits, underscores or periods.
- Optional contact email.
- Password entered twice through masked local terminal input.

Username is the login identifier. It is trimmed and normalized to lowercase. Email is contact information and is not required for login. The password must meet the existing strength checks. Do not paste it into chat or put it in command-line arguments, reports, screenshots or Git.

## Isolated implementation check

The MariaDB first-owner tests used a disposable clone. The cloud concurrency and login tests used isolated fixtures. The 10 owner/username integration tests passed, including owner role, password hashing, audit logging, duplicate username/email rejection, concurrency, repeat rejection, session logout and authorization. No original account was changed or provisioned.

## Current live status

Migration 009 is applied to the original database. The operator confirmed the username pair `gk_admin` and `gk_owner`; the existing active admin was assigned `gk_admin` through the audited, target-guarded CLI. Its password hash and role were not changed. Owner display name `GK` and username `gk_owner` are confirmed. A read-only aggregate shows one active owner account, and the audit log records the provisioning event. Do not rerun provisioning: the CLI rejects a second owner. Supervised password authentication remains an operator-only local step. No public registration route is used.

### Confirmed live setup command

The live owner identity is approved as display name `GK` and username `gk_owner`. From the VS Code PowerShell terminal, run:

```powershell
Set-Location 'D:\G K paints'
npm.cmd run db:owner:first
```

At the prompts, enter `GK`, then `gk_owner`, leave optional email blank unless a verified contact email should be recorded, and type `CREATE FIRST OWNER gk_owner`. Enter the new strong password twice at the hidden prompts. Do not paste it into chat or command arguments. Continue only if the CLI prints target `gk_traders_paints` and runtime account `gk_app@127.0.0.1`. The CLI also enforces local non-production mode, an interactive terminal, named-lock concurrency protection, transactional creation, owner absence, duplicate checks and audit insertion.

The CLI displays its target database and restricted runtime account, requires typing `CREATE FIRST OWNER gk_owner`, refuses production and noninteractive execution, masks password input, checks for existing owner/super-admin accounts, serializes concurrent runs, and uses a transaction plus the existing audit table. Confirm the displayed target is `gk_traders_paints` on the original local instance before continuing. Never paste the password into chat.

## Separate TiDB Cloud owner

On the configured operator workstation, open a private PowerShell terminal in the project root. Run the following command once for the cloud environment.

~~~powershell
.\backend\scripts\cloud-owner.ps1
~~~

The helper loads the Windows user-protected runtime settings into the child process. It does not expose them in the command line or write them into the repository. Confirm the displayed target is TiDB Cloud / gk_traders_paints. Enter GK, gk_owner and an optional blank email. Confirm with TIDB CREATE FIRST OWNER gk_owner. Use a unique strong password at both hidden prompts. The operator must keep it private. Stop if the target or owner record is unexpected.

The existing local gk_admin password was preserved. The production cloud schema starts without local users. Use the cloud owner session to create the authorized cloud administrator after deployment. Test both accounts in separate browser sessions. Never copy authentication hashes between installations.

## Production cloud checkpoint - 21 December 2026

The protected production TiDB backup and the fresh privileged read-only comparison both show zero `users` and zero `admin_sessions`; this is separate from the already-provisioned local MariaDB owner. The Windows-protected cloud runtime profile was checked without printing credentials: production host, account prefix, port, schema and TLS all match the intended target. The cloud CLI now pins that exact restricted production account, host, port and schema before it can open a database connection. No cloud owner was created in this release preparation. Provisioning remains separately approval-controlled and must use the local masked password prompt; never copy the local account or session data.
