# phpMyAdmin cookie authentication

**19 December 2026 · Local login and logout verified**

Open [local phpMyAdmin](http://127.0.0.1/phpmyadmin/) and sign in interactively with an authorized MariaDB account. Use the password manager for the administrator credential. Log out using the navigation control. The website owner login is separate.

## Active configuration

Apache's running PID matched XAMPP's PID file. Its loaded configuration includes `conf/extra/httpd-xampp.conf`, which maps `/phpmyadmin` to `C:\xampp\phpMyAdmin` and applies `Require local`. The served theme asset matched that directory byte for byte. The installed 5.2.1 vendor configuration selects `config.inc.php` there. The previous file selected root automatically, permitted empty passwords and lacked a correctly sized encryption key. The approved change preserved the single TCP server on 127.0.0.1 and required no Apache or MariaDB restart.

- The server uses `auth_type=cookie`, with no automatic administrator username or password. Empty passwords, arbitrary database hosts and username recall are disabled.
- The installation uses a fresh 32-byte random encryption key. The key and session directory are outside the web root and repository, restricted to the Apache Windows user and SYSTEM. A missing or invalid key causes HTTP 503. An Apache identity change requires reviewing access to this private storage.
- The idle limit is 900 seconds. The login cookie lasts for the session and logout clears authentication cookies. phpMyAdmin enforces cookie-only sessions, HttpOnly and Strict SameSite. HTTPS sets Secure automatically. HTTP remains usable on the local machine.
- The existing `pma@localhost` control account still reads all 19 configured storage tables. It has no global privileges. Its local credential policy and existing grants were left intact. Review that account separately before any broader deployment.

## Verification and limitations

The unauthenticated login form appeared over HTTP and HTTPS with blank fields. Empty and incorrect passwords were rejected. The protected local credential opened the database list and the session ID rotated. The browser confirmed HttpOnly, Strict SameSite, session lifetime and path scope for the session and authentication cookies on HTTPS. Logout cleared the authentication cookie. Returning to the protected database list showed the login screen. There were zero page errors on the completed checks.

The first browser run saved a console preference automatically. See the [Phase 13H report](PHASE_13H_REPORT.md) for the checksum comparison. The repeat check blocked background preference writes and waited for the login form after the logout redirect. Future read-only checks should block `/config/set` and other background writes before sign-in.

The idle limit was checked against the installed configuration and code. The local HTTPS test allowed the development certificate and did not establish production certificate trust. Apache listens beyond loopback for other content. Local restriction was verified through its configuration and local access, without a remote client test. Keep administration private, use trusted HTTPS and recheck the access rule from a separate host before any production use.

The timestamped configuration backup and recovery procedure are in the [rollback plan](ROLLBACK_PLAN.md#phpmyadmin-configuration-rollback). For the configuration semantics, see the [phpMyAdmin 5.2.1 settings reference](https://docs.phpmyadmin.net/en/release_5_2_1/config.html) and [Apache local authorization](https://httpd.apache.org/docs/2.4/mod/mod_authz_host.html#reqlocal).
