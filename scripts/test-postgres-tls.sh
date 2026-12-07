#!/usr/bin/env bash
# Starts a disposable loopback-only PostgreSQL instance with a private test certificate.
set -euo pipefail
umask 077
pgbin=$(pg_config --bindir)
tmp=$(mktemp -d)
trap '"$pgbin/pg_ctl" -D "$tmp/db" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
port=$(node -e "const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})")
openssl rand -hex 24 > "$tmp/password"
"$pgbin/initdb" -D "$tmp/db" -U fixture --pwfile="$tmp/password" -A scram-sha-256 >/dev/null
openssl req -x509 -nodes -newkey rsa:2048 -days 1 -subj '/CN=localhost' -addext subjectAltName=DNS:localhost -keyout "$tmp/db/server.key" -out "$tmp/db/server.crt" >/dev/null 2>&1
"$pgbin/pg_ctl" -D "$tmp/db" -l "$tmp/server.log" -o "-k $tmp -h localhost -p $port -c ssl=on" -w start >/dev/null
for scenario in trusted untrusted wrong-host; do
  SCENARIO="$scenario" TLS_DIR="$tmp" TLS_PORT="$port" NODE_EXTRA_CA_CERTS="$([ "$scenario" = untrusted ] || echo "$tmp/db/server.crt")" node --input-type=module <<'JS'
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {operatorTarget,openOperatorDb} from "./scripts/operator-target.mjs";
const host=process.env.SCENARIO==="wrong-host"?"127.0.0.1":"localhost";
process.env.TGOI_DB_TARGET=host+":"+process.env.TLS_PORT+"/postgres";
process.env.DATABASE_URL="postgresql://fixture:"+readFileSync(process.env.TLS_DIR+"/password","utf8").trim()+"@"+process.env.TGOI_DB_TARGET+"?sslmode=verify-full";
const target=operatorTarget();
if(process.env.SCENARIO==="trusted"){
  const db=await openOperatorDb(target);
  try {assert.equal((await db.prepare("SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()").get()).ssl,true);}finally{await db.close();}
}else{await assert.rejects(openOperatorDb(target),/Could not verify/);}
JS
done
echo 'PostgreSQL TLS: trusted hostname passed; untrusted certificate and hostname mismatch rejected.'
