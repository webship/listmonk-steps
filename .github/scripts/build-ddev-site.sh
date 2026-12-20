#!/usr/bin/env bash
# Builds the newsletter manager the suite runs against, in a DDEV project of
# type generic with a PostgreSQL database: the official release of the server
# (its tarball checked against the release's checksums), served as a daemon of
# the web container at https://<PROJECT_NAME>.ddev.site, its mail sent to the
# mail catcher every DDEV project has (its inbox at port 8026 of the same
# address). The site script of this pack (site/bin/site.mjs) then sets it up
# for the suite: the address of the site and the mail server in the settings,
# the user roles and the accounts (administrator, editor, viewer), and counts
# what the site holds.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME      the DDEV project name                          (default listmonksteps)
#   SITE_DIR          the project folder                             (default a new temporary folder)
#   SERVER_VERSION    the release of the server                      (default 6.2.0)
#   SITE_PASSWORD     the password of the accounts                   (default the Webship Workspace's
#                     shared test password, dD.123123ddd)
#   MEMORY_LIMIT      the memory cap of the web container            (default 1g; the database 512m)
#   START_LOCK        a lock file held (flock) while the project starts, on a machine where other
#                     builds start projects too                    (default none)
#   FIRST_RUN         1: install with no account at all, so the site shows its first-run screen
#                     (tests/first-run/ makes the administrator there); then run this script again
#                     with ACCOUNTS_ONLY=1 for the settings, the roles and the other accounts
#   ACCOUNTS_ONLY     1: build nothing; set the site up for the suite (settings, roles, accounts)
#   COUNTS_ONLY       1: build nothing; print what the site holds, to compare runs
#
# Everything is made up: the sample data the installer adds (two lists, two
# subscribers at example.com, a campaign, the templates) and the accounts.
# Mail never leaves the project: the server sends it to the mail catcher.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-listmonksteps}"
SERVER_VERSION="${SERVER_VERSION:-6.2.0}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
SITE_URL="https://${PROJECT_NAME}.ddev.site"

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A command in the web container, with stdin closed (an open stdin pipe keeps
# some tools waiting for input).
in_web() {
  ddev exec "$1" </dev/null
}

# The password of the accounts goes to the site script through a file only the
# owner reads, never on a command line (a failing command line is echoed).
site_script() {
  local password="${SITE_PASSWORD:-dD.123123ddd}"
  ( umask 077; printf '%s' "$password" > .site-password )
  in_web "cd /var/www/html && SITE_URL='$SITE_URL' node --no-warnings bin/site.mjs $1"
}

if [ "${COUNTS_ONLY:-}" = "1" ]; then
  in_web 'cd /var/www/html && node --no-warnings bin/site.mjs counts'
  exit 0
fi

if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then
  site_script setup
  exit 0
fi

# A project of this name somewhere else is somebody else's: never touch it.
if ddev describe "$PROJECT_NAME" -j </dev/null >/dev/null 2>&1; then
  EXISTING="$(ddev describe "$PROJECT_NAME" -j </dev/null 2>/dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
  if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
    echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
    exit 1
  fi
fi

# A generic project with a PostgreSQL database: the web container runs no web
# server of its own; the router sends ports 80 and 443 of the project's address
# to the server on port 9000.
ddev config --project-type=generic --webserver-type=generic --docroot="" --project-name="$PROJECT_NAME" \
  --database=postgres:16 --nodejs-version=24 </dev/null

cat > .ddev/listmonk-serve.sh <<'SERVE'
#!/usr/bin/env bash
# Serves the newsletter manager on port 9000, its data in the project's
# PostgreSQL database. It waits for the binary rather than fail.
cd /var/www/html && [ -x bin/listmonk ] || { sleep 5; exit 1; }
exec bin/listmonk --config ''
SERVE
chmod +x .ddev/listmonk-serve.sh
cat > .ddev/config.listmonk.yaml <<'CONFIG'
# The newsletter manager in this project. The web container serves no files of
# its own: the router sends ports 80 and 443 of the project's address to the
# server on port 9000, which the web container runs as a daemon. Its settings
# come from the environment: the database is the project's PostgreSQL.
web_extra_exposed_ports:
  - name: listmonk
    container_port: 9000
    http_port: 80
    https_port: 443
web_extra_daemons:
  - name: listmonk
    command: "bash /var/www/html/.ddev/listmonk-serve.sh"
    directory: /var/www/html
web_environment:
  - LISTMONK_app__address=0.0.0.0:9000
  - LISTMONK_db__host=db
  - LISTMONK_db__port=5432
  - LISTMONK_db__user=db
  - LISTMONK_db__password=db
  - LISTMONK_db__database=db
  - LISTMONK_db__ssl_mode=disable
CONFIG
# A memory cap, so a build on a shared machine never takes more than its share.
cat > .ddev/docker-compose.memory.yaml <<MEM
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
  db:
    mem_limit: 512m
MEM

# The site script, before the first start.
rm -rf bin
cp -a "$REPO_DIR/site/." .
mkdir -p bin

if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y </dev/null
else
  ddev start -y </dev/null
fi

# The release for the container's architecture, checked against the release's
# own checksums; only the server's binary is kept.
in_web "set -e; cd /var/www/html/bin; case \"\$(uname -m)\" in x86_64) arch=amd64 ;; aarch64) arch=arm64 ;; *) echo \"No release for \$(uname -m)\" >&2; exit 1 ;; esac; \
  tgz=listmonk_${SERVER_VERSION}_linux_\${arch}.tar.gz; base=https://github.com/knadh/listmonk/releases/download/v${SERVER_VERSION}; \
  curl -fsSL -o \"\$tgz\" \"\$base/\$tgz\"; curl -fsSL -o checksums.txt \"\$base/listmonk_${SERVER_VERSION}_checksums.txt\"; \
  grep \" \$tgz\$\" checksums.txt | sha256sum -c -; tar xzf \"\$tgz\" listmonk; rm -f \"\$tgz\" checksums.txt; ./listmonk --version | head -1"

# The database: the installer's tables and sample data; with no FIRST_RUN, the
# administrator too (the installer makes it from the environment).
if [ "${FIRST_RUN:-}" = "1" ]; then
  in_web 'cd /var/www/html && bin/listmonk --config "" --install --idempotent --yes'
else
  ( umask 077; printf '%s' "${SITE_PASSWORD:-dD.123123ddd}" > .site-password )
  in_web 'cd /var/www/html && LISTMONK_ADMIN_USER=administrator LISTMONK_ADMIN_PASSWORD="$(cat .site-password)" bin/listmonk --config "" --install --idempotent --yes'
fi
ddev exec "supervisorctl restart webextradaemons:listmonk >/dev/null 2>&1; true" </dev/null
in_web 'cd /var/www/html && node --no-warnings bin/site.mjs wait'

if [ "${FIRST_RUN:-}" != "1" ]; then
  site_script setup
fi

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built the newsletter manager ${SERVER_VERSION} at $SITE_URL (its inbox: $SITE_URL:8026)"
