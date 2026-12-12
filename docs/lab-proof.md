# Lab proof: no network traffic

Run on 2026-12-12 against commit `c2db26d`+ (the `scripts/e2e_flow.py` commit).

## Setup

- Windows 11 Pro PC, Hyper-V enabled. One Ubuntu 24.04 (generic cloud image) VM, 2 vCPU, 2 GB.
- The VM is on an **Internal** virtual switch (`fglab-int`, host `10.77.0.1/24`, guest `10.77.0.2/24`). There is no NAT,
  no gateway and no bridge, so the guest cannot reach the internet at all. The only path is host to guest SSH, used to drive the test.
- FreeGarage's source (`git archive HEAD`) was unpacked in the guest. Nothing was installed; the guest's own Python 3.12 ran it.
- The host captured every packet to or from the guest with `pktmon` (filter on `10.77.0.2`) during the whole run.

## Run

`python3 -m freegarage --no-open` in the guest, then `scripts/e2e_flow.py` (demo save, edit cash, backup, write, re-read, undo):

```
open      : Lucia cash 12000
edit+write: Lucia cash 17000 | backup 20261212T215711-75506631
undo      : Lucia cash 12000
backups   : 2
E2E PASS
--- connections owned by python (non-loopback): none
--- listening: LISTEN 127.0.0.1:8765  python3
```

## Capture

572 packets were captured. Classified by address and port:

```
299  10.77.0.2 -> 10.77.0.1  TCP port 22
273  10.77.0.1 -> 10.77.0.2  TCP port 22
```

All 572 are the SSH control channel used to run the test. There is no other packet: no DNS, no ARP-to-internet, no HTTP(S).

## Limits

- This proves the current build (no GarlicSaves client yet, so no allowed host to see). When that client exists, the same
  run must show only `garlicsaves.com` in Agree mode and nothing in "own PS5" mode.
- Linux guest, not Windows: the Windows run is still to do.

## Recheck on the Mac, commit `16714c3` (all pages in)

`scripts/e2e_flow.py` passed again against the current build. While it ran, the server process (`lsof -a -p <pid> -i`) held
exactly one socket: `localhost:8793 (LISTEN)`. The page screenshots (`scripts/pages.mjs`, `scripts/screens.mjs`) also log every
browser request, and none left 127.0.0.1. This is a local check, not a packet capture; the capture above is the one made on the
isolated switch. The Windows run is still to do.
