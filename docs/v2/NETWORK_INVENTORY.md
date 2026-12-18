---
title: Network request inventory and polling pass
type: output
status: active
created: 2026-12-18
updated: 2026-12-18
---
# Network inventory (Varath World, Supabase REST, no realtime)

**Evidence class: verified** for the measurements (mocked Supabase at the network layer, headless Chromium, 60 s per scenario, `npm run test:net`; before = commit `86f80dc`, after = this branch). **Not measured:** real Supabase latency, real mobile radios/battery, many concurrent players. Request *counts* are what was measured, not bytes or server cost.

Supabase here is plain REST; there is no websocket. Polling is the only way a player learns of an invitation, a chat line, a friend's presence or a duel challenge. The Free-plan Realtime limits (research log R1) are not in play today, so the saving is about request volume, battery and free-tier headroom, not an outage risk.

## Endpoints

| Endpoint | Purpose | Before | After | Activation / condition | Needed? |
|---|---|---|---|---|---|
| GET `duel_msgs` | duel challenges + moves | 1.2 s always | 4 s idle, 1.2 s while a duel is live, 15 s hidden, 8 s on idle > 60 s | signed-in only | Yes: incoming challenges must arrive |
| GET `trades` | trade invitations + active trade | 1.5 s always | 4 s idle, 1.5 s while a trade is open, 15 s hidden | signed-in only | Yes |
| POST `world_presence` | publish own position | ~1.5 s always | 2 s while moving, 10 s heartbeat when still, 12 s hidden; skipped if unmoved | signed-in only | Yes (others see you) |
| GET `world_presence` | see nearby players | ~1.5 s always | 2 s when ghosts are present, 5 s alone, paused hidden | signed-in only | Yes while visible |
| GET `world_chat` | chat lines | ~3.5 s | 1.5 s when other players are nearby, 5 s alone, 20 s hidden | signed-in only | Yes |
| GET `friendships` | friend list / requests | 3 per minute | 20 s, 60 s hidden | signed-in only | Yes (friend invites) |
| POST `world_saves` | cloud save | per change | deduped (ignores `playMs`), at least every 5 min, only on change | signed-in only | Yes |
| POST `world_hiscores` | leaderboard | with every save | only after a *successful* save | signed-in only | Yes |

All pollers go through `src/client/pollGovernor.ts`: one request in flight, exponential backoff to 60 s on failure, ±10 % jitter, slow-down after 60 s without input, wake on tab-visible. Offline characters make **zero** of these requests.

## Measured request totals (60 s each)

| Scenario | Before | After | Change |
|---|---|---|---|
| Idle (standing still) | 193 (3.22/s) | 82–83 (1.38/s) | **-57 %** |
| Active play (moving) | 193–194 | 83–88 | **-55 %** |
| Social (chat traffic + players nearby) | 226–227 | 130–137 | **-41 %** |
| Background tab | 195–196 | 17–18 (0.3/s) | **-91 %** |

(Two independent runs per build; the ranges are those runs.)

## Functional tradeoffs (invitations preserved, but slower)

Time from the server holding a new invitation or chat line until it is on screen, idle player, measured from the moment the mock flipped:

| | Before | After |
|---|---|---|
| Trade invitation | 0.5 s | **3.8 s** |
| Chat line (alone) | 1.5 s | **4.3 s** |

- Invitations are **not** dropped when no session is open; the idle poll keeps running at 4 s. The cost is up to ~4 s extra delay, which I judge acceptable for invitations and for chat when alone; it is **not** acceptable for conversation, so chat returns to 1.5 s as soon as other players are nearby (social scenario).
- A hidden tab is polled at 15–20 s. A backgrounded phone sees a trade invitation up to ~15 s late. Real push (service worker/web push) would fix this and needs infrastructure; not done (no new cost).
- **Margin is thin:** the heartbeat is 10 s and a ghost is treated as gone after `STALE_MS` was 15 s, so one late or failed heartbeat makes a still player flicker out for a moment; a hidden tab (12 s) is shown as gone by design. `STALE_MS` is now 25 s (a vanished player lingers up to 10 s longer); a two-client test is **outstanding**.
- The measurement flaw found while doing this: the first latency probe timed from the first GET after the flip and understated delay. Fixed to time from the flip (`tools/netmeter.ts`); the numbers above are from the fixed tool.

## Recommended next steps (not done)
1. One multiplexed "inbox" request (a Postgres view/RPC returning trades, duels, friends, chat in one call) would cut the idle floor to roughly one request per 4 s. Needs additive SQL on the shared project; belongs in the trust-fix package (D-008).
2. Supabase Realtime Broadcast for invitations once the plan and connection limits are confirmed (owner decision; may have a cost).
