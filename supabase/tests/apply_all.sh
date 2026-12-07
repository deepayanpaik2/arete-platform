#!/bin/bash
# Rebuilds the throwaway local test database from scratch. Usage: tests/apply_all.sh
set -e
cd "$(dirname "$0")/.."
run(){ su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $1 -f $PWD/$2" ; }
su postgres -c "psql -q -c 'drop database if exists arete_test' -c 'create database arete_test'" 2>/dev/null
run arete_test tests/00_supabase_stub.sql 2>&1 | grep -v -e wal_level -e HINT || true
for f in migrations/*.sql seed/seed.sql; do echo "applying $f"; run arete_test $f; done
