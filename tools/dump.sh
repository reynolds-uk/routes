#!/bin/bash
# keeps what a hook was given
{ echo "=== $1 ppid=$PPID $(tr '\0' ' ' < /proc/$PPID/cmdline | cut -c1-120)"; env | grep -E "^(GROK|COPILOT|HERMES)_" | cut -c1-120; head -c 1800; echo; } >> /tmp/dump.txt
