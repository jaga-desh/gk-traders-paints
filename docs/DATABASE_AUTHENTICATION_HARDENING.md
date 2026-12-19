# MariaDB authentication hardening

## Finding

On 18 December 2026, the approved hardening was applied to the original MariaDB 10.4.32 instance at `127.0.0.1:3306`. The existing root host rows `localhost`, `127.0.0.1` and `::1` now use configured `mysql_native_password` authentication. Password-protected login succeeded as `root@localhost`; passwordless login was rejected. Existing root grants and host rows were preserved. The website continues to use the restricted `gk_app` account.

## Isolated rehearsal

On a disposable copy only, all three existing root host entries were assigned a strong locally generated credential without changing host restrictions. New credential authentication worked; empty-password login failed. Existing runtime login and privilege-table checks remained good. Clone port 43318; data directory and evidence are documented in `PHASE_13H_REPORT.md`. Password is stored encrypted outside the repository.

The owner separately approved an offline backup and restoration rehearsal. The full snapshot at `D:\MariaDB_Backup_2026_12_18\full-offline-20261218-20261218-225216` contains the original data directory and active `my.ini`; all 628 manifest entries passed size and SHA-256 verification. A disposable restore started on loopback port 43319, accepted local administrator recovery access, passed extended system/database checks and preserved the recorded schema/data counts.

## Original change verification

- A fresh manifest pass verified all 628 backup entries and zero mismatches; current client record counts matched all 259 baseline tables and 649 rows.
- A strong random secret was protected by Windows DPAPI in the current user profile, then saved to the user's password manager before the change.
- The clone-rehearsed `ALTER USER ... IDENTIFIED BY ?` method changed only the three approved root authentication records. `SHOW GRANTS` confirmed each retains full global privileges with grant option.
- Direct comparison with the pre-change export verified nine identities, six unchanged non-root records, seven schema grants, 46 table grants and one proxy grant. MariaDB rewrote the root access mask from 64 set bits to 30. All 30 privilege flags remain enabled for each root host on this server. See the [verification record](PHASE_13H_REPORT.md#post-regression-verification-on-19-december-2026).
- `gk_app` authentication, 7/7 isolated database integration tests, 289-table integrity check and API readiness all passed after the change.
- The instance binds to IPv4 loopback and resolves 127.0.0.1 to `root@localhost`; the other two root entries' authentication metadata and grants were verified, but separate connections to them were not possible under the unchanged listener configuration.

Keep the credential in the password manager and protected local DPAPI store. A phpMyAdmin login failure should first be diagnosed through an authorized local MariaDB client. A phpMyAdmin configuration rollback must preserve the secured MariaDB accounts. The [offline restore](ROLLBACK_PLAN.md) predates hardening and requires separate approval.

## phpMyAdmin verification on 19 December 2026

The local login form accepted the existing protected administrator credential and rejected empty and incorrect passwords. The session ID rotated on login. The database list required authentication again after logout. Both restricted database clients authenticated and read their expected categories. The runtime identity could not read global privileges, and the integration identity could not read client categories. No passwords or grants were changed. The [phpMyAdmin report](PHPMYADMIN_SECURITY_REPORT.md) documents session settings and the console preference side effect.
