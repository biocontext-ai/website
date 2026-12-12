#!/bin/sh
# Kept for schedulers that still call this script. New setups run scripts/cron.mjs directly (see README).
exec node "$(dirname "$0")/scripts/cron.mjs" stars readme ratelimit-cleanup
