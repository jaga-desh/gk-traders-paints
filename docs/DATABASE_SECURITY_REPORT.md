# Database security review

**19 December 2026 · Phase 13H accepted, live Migration 008 and Approval D runtime grants verified**

**Current Approval D state:** nine original accounts, seven schema grants and 55 table grants. `gk_app@127.0.0.1` has 36 exact-client-schema table grants, no schema or global privileges and no GRANT OPTION. The twelve clone denials covered DDL, account administration, cross-schema and credential reads, and prohibited record modification. Original runtime cross-schema and system-table reads were denied; passwordless root login was rejected. All 266 original data checksums and 296 table integrity checks matched after granting. Earlier inventory counts below are historical checkpoints. See [current verification](RUNTIME_DATABASE_PERMISSION_VERIFICATION.md).

## Historical Approval C and Phase 13H checkpoints

## Phase 13J owner account inspection

Read-only inventory on 19 December found one active `admin` role user, no `owner` or `super_admin` users, and no current admin sessions. The user table has no lockout column; login rate limiting is present in the API. The active admin account has a stored password hash, whose value was never displayed. No credential was attempted. The approved first-owner CLI passed seven isolated tests. It has not been run on the original; name/email confirmation and separate live execution approval are pending. No original account, schema, grant or business data changed. See [owner authentication evidence](LIVE_OWNER_AUTHENTICATION_REPORT.md) and [CLI security report](FIRST_OWNER_PROVISIONING_SECURITY_REPORT.md).

Approval C used the exact-schema temporary migration account and then revoked its four grants and removed it. Its authentication was rejected after cleanup. The remaining inventory is nine accounts, seven schema grants and 46 table grants. The temporary credential was removed from the current-user store and the protected recovery copy. The live runtime account still has its existing 27 table grants and no global or schema grant. Admin tracking and management writes require separately approved table permissions. See the [live report](MIGRATION_008_LIVE_EXECUTION_REPORT.md) and [permission matrix](RUNTIME_DATABASE_PERMISSION_MATRIX.md).

The accepted browser metadata change accounts for the entire 258/259 historical checksum result. The fresh baseline retained that timestamp and all 36 client checksums. The original account and permission inventory remained unchanged. The active cookie configuration matched the approved file and the unauthenticated form required login.

On the disposable server only, the migration identity had SELECT, INSERT, CREATE and ALTER on the one escaped test schema. The management test identity had schema DML only. Both had zero global privileges and failed the expected cross-schema and prohibited operation checks. A separate clone identity matched the 27 public runtime grants. It could read the public API but could not read the new admin tracker. Review runtime management access independently before enabling administration. The clone is offline. See the [temporary account and cleanup proposal](LIVE_MIGRATION_008_PLAN.md#temporary-migration-identity).

> Original MariaDB administrator protection remains in effect. phpMyAdmin now uses interactive cookie authentication. The pre-change and post-login inventories of account and permission records matched, including 9 accounts, 7 schema grants, 46 table grants and one proxy grant. All 289 tables passed integrity checks. The browser saved an existing console preference, affecting the timestamp in one phpMyAdmin storage row. See [Phase 13H](PHASE_13H_REPORT.md) for the comparison and [phpMyAdmin security](PHPMYADMIN_SECURITY_REPORT.md) for the browser checks.

## Findings

| Area | Observed state | Action/status |
|---|---|---|
| Server | MariaDB 10.4.32 at `127.0.0.1:3306` | Loopback only; do not expose publicly |
| Root accounts | `localhost`, `127.0.0.1`, `::1` now have `mysql_native_password`; protected login succeeds; passwordless login denied | Complete; existing hosts and full global grants retained |
| Anonymous accounts | No active anonymous rows in global account table; historical anonymous grants on `test` patterns remain | Review before cleanup; no deletion performed |
| Application identities | `gk_app` is runtime account; non-root named accounts have zero global access mask | Existing recovered grants preserved; no production grants changed |
| phpMyAdmin | Interactive cookie authentication, empty passwords rejected, no embedded administrator credentials | Logout and subsequent denial verified on loopback |
| Configuration storage | Existing local control account read all 19 mapped tables | No global privileges. Its password policy was outside this change |
| Firewall | Profiles enabled; no enabled inbound allow rule returned by inspection | Policy/third-party rules not conclusively excluded |
| `my.ini` ACL | Inherited `Users`/`Authenticated Users` access | Tightening needs XAMPP service identity test and approval |
| `.env` ACL | Restricted local principals; ignored by Git | Values never displayed |

Before Phase 13H hardening, root passwordless access succeeded and the plugin was not explicitly named. After the approved change, all three root entries report `mysql_native_password`, passworded access succeeds through `root@localhost`, and empty-password login is rejected. No OS/socket authentication conclusion is needed for the current state.

## Existing controls

The API connects with restricted `gk_app` credentials, JWTs use HS256 with issuer/audience and 15-minute expiry, sessions are persisted/revocable, login is rate limited, and roles are checked at the API. MariaDB remains loopback-bound. Phase 13F confirmed cross-schema denial and verified the recovered grant inventory. `npm audit --omit=dev` reported zero vulnerabilities at review time.

## Remaining security work

1. Keep administration private. Verify external denial and trusted HTTPS in the deployment environment. The local Apache alias uses `Require local`. The web server also listens on non-loopback interfaces.
2. Review historical anonymous `test` grants with their owner; revoke only after separate approval and dependency checks.
3. Review `my.ini` ACLs against the actual XAMPP service identity before any tightening.
4. Confirm deployment-specific firewall rules, TLS, proxy, private storage and secrets before production release.

Live Migration 008, account changes, owner verification and release are separate decisions. See [Phase 13H](PHASE_13H_REPORT.md).
## Approval A result, 19 December 2026

The protected full offline backup at `D:\MariaDB_Backup_2026_12_19\pre008-20261219-081201` was hash verified across 634 files. Its isolated restoration on port 43321 matched 259/259 table checksums, 289/289 integrity checks and all 649 records, then shut down cleanly. The original returned to HTTP 200 liveness and readiness with its 007 marker and original grants. See [Phase 13I](PHASE_13I_REPORT.md#approval-a-offline-backup-19-december-2026) for the maintenance timing, recovery evidence and remaining approvals.

## Approval B verification

The original instance now contains the temporary `gk_mig_phase13i@127.0.0.1` account with only SELECT, INSERT, CREATE and ALTER on the escaped application schema. It has no global privileges or grant option. Four prohibited access attempts were denied. Account inventory changed from nine to ten and schema grants from seven to eight. All 46 table grants and all earlier account and grant rows were preserved. Its password is kept in a private user-bound DPAPI file outside Git. The account is scheduled for approved cleanup after Migration 008 or cancellation. The full offline backup predates it.
# Username migration security note — 19 December 2026

Migration 009 was limited to the restored loopback clone schema `gk_test_phase13i_20261219` on port 43320. Its migration account had schema-scoped privileges, with no non-USAGE global grant. The migration added an optional unique username column and made contact email nullable; it did not reset account passwords, create MariaDB accounts or alter grants. The original database remains unchanged and readiness remains verified at HTTP 200. Migration 009 has not been approved for the original database.

One clone-only `SHOW GRANTS` inspection emitted the migration account's stored authentication hash in the local command output. The value is not repeated in documentation or logs. The verifier was corrected to parse grant scope in memory and output only sanitized booleans. No original account or credential was affected. Refer to [USERNAME_AUTHENTICATION_MIGRATION_PLAN.md](USERNAME_AUTHENTICATION_MIGRATION_PLAN.md).

## Phase 13J preparation security update — 19 December 2026

Fresh read-only runtime authentication to the original schema succeeded at loopback MariaDB 10.4.32. The server reports bind address `127.0.0.1`; API health/readiness returned 200. 007 and 008 markers matched. 009 is absent. Runtime credentials were not displayed. Prior inventory values (nine accounts, seven schema grants and 55 table-grant entries) remain the established baseline; this restricted runtime-only check did not independently enumerate `mysql` grants. No original password, account, grant, schema or business record was changed.

The earlier grant diagnostic disclosure was confined to a disposable clone identity. That clone remains offline/retired, and its stored value is omitted. Do not reuse it; fresh clone verification must redact grants in memory. See [Migration 009 rehearsal report](MIGRATION_009_REHEARSAL_REPORT.md).

## Final Migration 009 security update — 19 December 2026

The approved Migration 009 was applied to the original loopback database after a verified backup and successful rehearsal on the restored clone. A temporary account was limited to `ALTER` on `users` and `SELECT, INSERT` on `schema_migrations`, with no schema-wide or global privilege; it was dropped after verification. The live and clone account counts and global/schema/table/column privilege rows match outside the clone-only test schema. The runtime account continues to use restricted credentials; the API process does not use root credentials.

Independent post-migration checks confirmed the expected migration marker/checksum, nullable username/email schema, unique index, preserved user row data, 42 other table checksums, and integrity checks for all 43 original tables. At that verification point Migration 009 had not assigned a username or created an owner. No password hash, original application role or client record was changed. API liveness/readiness both return HTTP 200. Historical 001–006 tracking remains unknown and unstamped.

## Confirmed admin username assignment — 19 December 2026

After the operator confirmed `gk_admin` / `gk_owner`, a target-guarded local CLI verified the original loopback schema, its port and restricted `gk_app` identity. It assigned `gk_admin` to the sole active admin account inside a transaction and wrote an audit event. The SQL updated only `users.username` where it was null; it did not write the password hash, role, grants or client records. The first owner remains unprovisioned pending private local masked password entry.
