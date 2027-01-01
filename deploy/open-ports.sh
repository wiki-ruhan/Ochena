#!/usr/bin/env bash
# Opens Ochenaa's ports in this server's own firewall. Oracle's Ubuntu ends its list with a "reject everything" rule,
# so our rules must sit above it. Safe to run again.
set -euo pipefail
open() { # protocol, ports
  sudo iptables -D INPUT -p "$1" -m multiport --dports "$2" -j ACCEPT 2>/dev/null || true
  sudo iptables -I INPUT 1 -p "$1" -m multiport --dports "$2" -j ACCEPT
}
open udp 3478,5349,50000:50999
open tcp 80,443,3478,5349
sudo netfilter-persistent save >/dev/null 2>&1 || true
