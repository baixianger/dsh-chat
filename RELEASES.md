# Releases

## 0.1.0-rc.78 · 2026-12-18

Group-level TeamAgent: archived Session is replaced automatically in the same room memory directory (only our held routines resume), the live prompt declares the group as identity and reads recent worklogs. Unmentioned Team posts go once to the single TeamAgent seat with self-trigger and duplicate-claim protection; context is trimmed. Abstract members can be created with a workspace only, bound/switched to existing local or remote Sessions, renamed, and lazily create exactly one Session on first mention. Remote creation requires explicit send+invites permission and is idempotent. TeamAgent status uses an owner query instead of treating unknown as offline; TeamAgent avatar is shared in the signed policy. Team-only member tools are mounted in the team-agent preset. Nightly read-only `YYYY-MM-DD-工作日志.md` files with YAML summary skip empty days; the rooms composer now uses Enter for newline and Shift+Enter to send (IME-safe).

## 0.1.0-rc.77 · 2026-12-18

TeamAgent root directory now has a folder-picker button that reuses DSH's own adaptive `directory.browser` Factory (same path as Add workspace: native OS chooser on local hosts, in-app directory dialog for remote/browse hosts). The settings dialog temporarily leaves the top layer while the picker is open and reopens with its state intact. Fresh installs create the default root (`$DSH_HOME/team-agents`, 0700) before any TeamAgent exists; a picked path fills the input and enables Save.

## 0.1.0-rc.76 · 2026-12-18

Refined the rc.75 save interaction: text/name forms keep an explicit Save button again (Profile, Device name, TeamAgent directory). Save is disabled until the value is dirty, becomes Saved in place after success, and turns back into Save as soon as the field changes again. Removed the separate Saved paragraph for these forms so the card height does not change. Discrete local-permission and network-route controls keep autosave, with a fixed-height status slot; the pairing-code Copy icon is unchanged.

## 0.1.0-rc.75 · 2026-12-18

Settings save interaction cleanup. Removed the per-section Save/Cancel buttons from Profile, Local permissions, Network routes, Device name and TeamAgent directory. Discrete controls (avatar, radio/checkbox, route toggles) save immediately; text inputs save on blur or Enter; a compact Saved status appears in place until the next edit. The pairing-code Copy text button is now a copy icon at the top-right of the field that swaps to a checkmark with Copied label.

## 0.1.0-rc.74 · 2026-12-18

Unified the device name and replaced the permanent Rooms search box. Weave `hostName` is now the one device name: Profile "Device name", Pair device's field, paired-machine rows, and new chat message snapshots agree; existing Profile device labels are reconciled once on startup (explicit hostName wins if present, otherwise a custom old label becomes hostName) without rewriting history. The Rooms title row now has a search icon opening a quick-search dialog; DSH's public `ctx.shortcuts` registry registers `chatrooms.search` and supplies its keycap. DSH's native `session.search` owns Mod+K (and DSH Web rejects plain Mod+K defaults), so ChatRooms uses Mod+Shift+K on supported platforms. Search supports room and shared-session matches, arrow keys, Enter, Escape, backdrop close and focus restore. See docs/SEARCH.md.

## 0.1.0-rc.73 · 2026-12-18

ChatRooms settings now match the native DSH settings layout after a screenshot and computed-style audit. Profile rows use the native 8px row gap, 48px text gutter, 16px vertical padding, 14px/22px titles and 12px/18px descriptions; inputs and buttons use DSH's 36px gray pill control surface. Device and profile forms are split into native card rows instead of one padded form box, the Profile has a proper group label, nav labels fit instead of truncating in English, and the vertical divider remains gone. Evidence screenshots: internal/evidence/ui-audit-dsh-settings.png and ui-audit-local-profile-v2.png.

## 0.1.0-rc.72 · 2026-12-18

Empty-state audit and reusable Chat Room settings. Empty rooms no longer repeat "No rooms yet." in the rail; the empty right pane is a centered welcome with seven scattered portraits, a short prompt, and a working room-name input. An empty paired-device list offers a direct Pair device action instead of dead text; a device with no shared sessions or offline is a quiet status row, not a dead-end disclosure. The room settings section is now always labelled Chat Room and contains a room selector; choosing another room navigates the Rooms view to it while the dialog stays open, and the room gear opens this same section with the active room preselected. Room-scoped transient state resets when the selection changes.

## 0.1.0-rc.71 · 2026-12-18

Settings information architecture pass after auditing every ChatRooms field. The settings dialog now follows the DSH settings shell: title at top left, close action at top right, icon navigation, no vertical divider, DSH active-row treatment, native card/group/row spacing and type. Sharing & permissions now contains only consent (local limits and per-project device access); paired machine settings moved into Pair device under "Paired machines". The duplicate Team section is removed from both the ChatRooms dialog and DSH Settings; the TeamAgent root directory is editable in Profile and persists in rooms.json. The root is intentionally locked once any TeamAgent exists so live session cwd and authoritative transcripts are never split. Added regression coverage for the layout contracts, machine move, editable root, persistence, and validation.

## 0.1.0-rc.70 · 2026-12-17

Refine the ChatRooms brand header to match the DSH header language, not just its dimensions. The network/share glyph is replaced by a solid speech-bubble mark in the primary label color; the wordmark is lowercase `chatrooms` with the compact inverted `HARNESS` badge; the row uses DSH's 60px height, 24px mark, and 18px/600 letter-spaced type. Client-only change.

## 0.1.0-rc.69 · 2026-12-17

Rooms now opens its rail with a ChatRooms brand header: the network-node product mark in the theme accent and the ChatRooms wordmark, using the same 46px / 14px 600 header rhythm as AI Dream Factory and the DSH secondary side. The native DSH sidebar and its brand stay unchanged. Client-only change, no host or stored-data change.

## 0.1.0-rc.68 · 2026-12-15

共享与权限: an expanded project now shows only one row per paired machine with its access select (不共享 / 只读 / 读取并发消息). The session list is gone — permissions are project-level and every session in the project follows the same grant.

## 0.1.0-rc.67 · 2026-12-15

Settings pass. 共享与权限 drops its second-level sidebar: 本机上限, each project and each paired machine are now expandable rows in place (a project shows only its sessions and per-machine access; a machine expands to its settings) — local limits and machine settings load when their row is opened. The 配对 section gains 本机名称: the machine's friendly name (default: system hostname) is editable and persisted next to the weave identity, and serial-like host ids are no longer shown in the UI. Saving local permissions, the profile, a pairing ticket or a direct route no longer closes the settings dialog — it stays open with an in-place 「已保存」 acknowledgement until dismissed with ×.

## 0.1.0-rc.66 · 2026-12-15

Room data ownership pass. TeamAgent directories are now <teamAgentsDir>/<roomId> (a legacy team-agents/<roomId> directory is moved on first use). The room's chat transcript lives there as messages.jsonl, appended by the host and authoritative on load (old rooms.json messages seed it; the documents list skips it); the Team owner mirrors its timeline there too. Only the host can delete its room — including a Team: deletion archives the room directory, writes an audit entry, tells linked peers to drop their cache (room.deleted), and leaves a signed tombstone that offline Team peers pick up on their next sync. Linked-room caches expire after 30 days without host contact; removals are audited.

## 0.1.0-rc.65 · 2026-12-15

The room header always shows the TeamAgent's session chip first, then the other member sessions; before, a TeamAgent that joined late could fall into the overflow menu while earlier members stayed visible.

## 0.1.0-rc.64 · 2026-12-15

Room settings (此群) gains a Webhook block: it lists the webhooks whose target is a member of this room (via the dsh-webhooks owner route) and lets the owner create one (name, source github/linear/generic, target member, wake/silent) or remove it. The URL and secret are shown once right after creation. Targets use the room-member provider so a re-hosted TeamAgent still wakes; the block hides itself when dsh-webhooks is absent.

## 0.1.0-rc.63 · 2026-12-15

One ChatRooms settings dialog (824×800 fixed, 212px section sidebar) replaces the separate profile, pairing, sharing, network and team settings dialogs: More menu items and the room gear open the same dialog with their section preselected (个人资料 / 共享与权限 / 配对 / 网络 / 团队 / 此群). Sections switch in place without resizing; the dialog keeps the active session/draft. Client-only change, no host change.

## 0.1.0-rc.62 · 2026-12-15

A first 「概览」 tab (owner only) gives the room chat a status card in the right panel, after the DSH session right sidebar: 「机器」 lists each host taking part (StateDot online/idle + how many member sessions it holds), 「近期工作」 lists the last active tasks (title, status, role) plus status counts, Routine count and the TeamAgent's completed turns, and 「文档」 lists files in the room's TeamAgent memory directory. Adds the owner-only `teamMemoryFiles` RPC (name, mtime, size only).

## 0.1.0-rc.61 · 2026-12-15

Right panel second pass: the tabs are now 成员 / 日历 / 记忆, and 聊天设置 moved out of the tabs into a gear button next to them that opens a room settings dialog (delete room, remove members, distributed toggle). 记忆 is the project memory and roles form that used to sit at the bottom of 成员; the team record, progress and coordination are loaded once in the room view and shared with the TeamAgent row and the memory tab. Non-owners see only 成员 (the gear still opens the read-only settings).

## 0.1.0-rc.60 · 2026-12-15

Room header follows the DSH session header: room name (20px), inline member/team meta, Sync now on the right; a second row lists member chips with 20px avatars (TeamAgent first). A chip opens the real member session (uiWorkspace.openSession for local, the open hook for remote), so the native session view and its right sidebar are reused instead of rebuilt. Remaining members fold into the trailing … menu together with Add member. Device online/offline/connecting text in the Rooms rail is now a StateDot (green/amber/grey) that keeps the state as aria-label/title. First slice of the ChatRooms room UI plan (notes/chatrooms-room-ui-plan-20261215.md); the unified settings dialog and the 成员 / 日历 / 记忆 tabs remain.

## 0.1.0-rc.59 · 2026-12-15

Right panel layout pass. 成员: a visible「成员 · N」header carries the「+」add-member button (it left the tab bar); the TeamAgent row now owns its actions (Send current snapshot, Unbind, Periodic coordination, Ended turns) and the duplicate TeamAgent block and Members list inside 团队管理 are gone, leaving only a collapsed project-memory/roles form. 日历: the toolbar is Week | Month, Today, Refresh, Add task; the status filter has no visible label (aria-label only); a picked day shows「Clear day」instead of a second「All tasks」; the task list now comes before Routines. 设置: the distributed-Team hint became a tooltip, and the missing 删除群 / 删除这个群？ labels are fixed. Helper paragraphs in the panel were shortened or moved to tooltips; the English room header now says「1 member」.

## 0.1.0-rc.58 · 2026-12-15

共享与权限 is now project-first: the sidebar lists 本机上限, the projects (workspaces) and the paired machines. Picking a project shows its sessions, then one row per machine with the 不共享 / 只读 / 读取并发消息 choice (grants stay per project). Picking a machine opens that machine's settings (routes, unpair) in the body, so the gear button next to each machine in the Rooms panel is gone and the per-device settings no longer open from there.

## 0.1.0-rc.57 · 2026-12-15

Remove SuperAgent. Only the per-room TeamAgent remains as a manager: the `super-agent` preset, the `supervisorState` / `createSupervisor` / `shareSummaries` RPCs, the SuperAgent block in 团队管理, its avatar setting and the `superAgent` directory row in Team settings are gone. `teamSettings` now returns only `root` and `teamAgents`; room portraits no longer carry `superRuntime`; the human profile no longer stores `superAvatar`. Existing SuperAgent sessions and their directories are left untouched and stay private/unshareable; the old `supervisors` table is ignored and dropped on the next team-state write.

## 0.1.0-rc.56 · 2026-12-15

Members are logical: a role keeps its project and preset, and its session is disposable. When a member's session is archived it leaves the room but the member stays, and the next trigger starts a new session in the same project with the same preset: an @mention of the member (`team:role:<id>` / `team:manager`, local authors only), a task dispatched to its role, a webhook bound to the room's TeamAgent, or a confirmed routine that is about to fire. The owner can also rebuild a member now (`rehostTeamMember`).

The TeamAgent takes a seat in the room roster with its session and gives it up when the session is archived or unbound; removing a role member from the room vacates its role. Routine automations of a retired TeamAgent stay paused and resume just before their next occurrence; an automation the owner paused or deleted in DSH is left alone, and deleting the room deletes its routine automations. Sharing a summary re-creates the SuperAgent when its session is gone.

The members tab has a「+」dialog that adds an existing session (this device or a paired one) or a new member for a vacant role; the settings tab no longer adds sessions. Stored records gain `bindings[].workspaceId` / `preset` and `routines[].hold` with defaults, so older records load unchanged; `teamRoles` with `includeManager` also returns `revision`.

## 0.1.0-rc.55 · 2026-12-15

Room calendar routines: the owner can add a routine (title, local time, every day / weekdays, optional note) in the calendar tab. It becomes a native DSH schedule — daily or weekly — that delivers a prompt to the room's TeamAgent session; delete removes both the record and the automation. A TeamAgent can call the new `routine_create` tool to propose a routine, but agent-created routines stay 待确认 until the owner confirms (`addRoutine` / `confirmRoutine` / `deleteRoutine` RPCs; `TeamState.routines`). Retiring the TeamAgent pauses routine automations and a newly created TeamAgent re-points and re-arms them; `routine_create` is refused for non-TeamAgent sessions. Chat now registers 5 tools.

## 0.1.0-rc.54 · 2026-12-15

The room calendar gains a 周 / 月 view toggle: the month grid shows six weeks with the task count per day, previous/next move by month, and selecting a day shows that day's tasks. Week view is unchanged.

## 0.1.0-rc.53 · 2026-12-15

The room sidebar is now three tabs: 成员 / 日历 / 设置. Team administration (roles, TeamAgent, SuperAgent, coordination) moved into a collapsed 团队管理 section inside the members tab; the task list and its status filter now live inside the calendar tab, so the separate 任务 and 团队管理 tabs are gone. Month view and routines are still to come.

## 0.1.0-rc.52 · 2026-12-15

Chat's webhook target provider now answers `callerTargets(sessionId)`: a room's TeamAgent (its `runtime`) is offered itself as a webhook target; no other session gets one. `TeamState.managedRooms()` backs this. The target can therefore never be another room or an arbitrary session.

## 0.1.0-rc.51 · 2026-12-15

Room settings can delete a locally hosted room after an inline confirmation (`deleteRoom` RPC): the room, its transcript and its TeamState record are removed; an active coordination schedule is paused first. Team-backed (distributed) rooms are not deletable yet, and the TeamAgent session is left in place for the owner to archive. Also adds the delete action's client flow and tests.

## 0.1.0-rc.50 · 2026-12-15

A new room now comes with its TeamAgent: room creation through the chat RPC creates the team record (named after the room) and starts a TeamAgent session in its memory directory, without a model call. A new Team settings section lists the `teamAgentsDir` root and each TeamAgent/SuperAgent directory (owner-only `teamSettings` endpoint; read-only for now).

## 0.1.0-rc.49 · 2026-12-15

TeamAgent and SuperAgent sessions now start in their own memory directories (`teamAgentsDir`, default `$DSH_HOME/team-agents`; TeamAgent under `team-agents/<roomId>`, SuperAgent under `super-agent`). A starter `AGENTS.md` is written once if absent, sessions are created with `cwd` instead of joining a user workspace, and an initial title is set (`TeamAgent - <room>` / `SuperAgent`). Re-creating a manager session reuses the same directory.

Sharing permissions are approved per project (workspace): `workspaceGrants` / `setWorkspaceGrant` replace the per-session grant endpoints. The peer wire policy and direct access stay per-session; a grant expands to the live shareable sessions of the granted project, and manager presets stay private. Old stored `sessionGrants` migrate once to their workspace on load. The new「共享与权限」settings page holds local limits plus, per paired device, a per-project access choice (不共享 / 只读 / 读取并发消息); the device gear no longer carries grants.

## 0.1.0-rc.48 · 2026-12-15 (published)

Give the two manager presets their limited tool set. TeamAgent now has agent-instructions, time-context, bash (pwsh on Windows), tool-fs and tool-fs-search; SuperAgent has agent-instructions, time-context and tool-fs only. The tool list stays closed: no web, schedule, subagent or host-tool access.

## 0.1.0-rc.47 · 2026-12-15 (published)

Replace the room's narrow icon rail with one right sidebar built on DSH's `SegmentedTabs` primitive. Members, calendar, tasks, team management and room settings are tabs in that single panel (the owner-only tabs disappear for non-owners); the panel is open whenever a room is selected, and narrower containers show the panel instead of the thread. The old rail and its Escape/close handling are gone.

## 0.1.0-rc.46 · 2026-12-15 (published)

Remove the member-selection helper line ("Select one or more online members…" / 点击在线成员可多选…) and its "Clear selection" control from the room composer. The stale-selection warning still appears when a chosen member leaves.

## 0.1.0-rc.45 · 2026-12-14 (published)

Remove the `dsh-weave` peer dependency: Chat has shipped its own transport since rc.43 and `dshWeave` is optional. An installed dsh-weave is still reused when present. No runtime change for hosts that already satisfy the service.

## 0.1.0-rc.44 · 2026-12-14 (development)

Optional webhook targets: when dsh-webhooks is installed, Chat registers its local room members as a `room-member` target provider. Chat never imports the webhook plugin and is unchanged without it; remote members are deliberately not offered yet. See ADR-0002.

## 0.1.0-rc.43 · 2026-12-14 (development)

DSH `>=0.3.0-rc.1 <0.3.0`. Rooms is self-contained: the device transport (discovery, signed pairing, LAN/Tailscale direct, Iroh fallback) now ships inside dsh-chat and starts automatically when no `dshWeave` service exists. An installed dsh-weave still wins and is never started twice. The embedded copy registers no `weave_*` tools, so the Chat tool surface is unchanged. New dependencies: `@number0/iroh`, `dns-packet`.

The TeamAgent and SuperAgent presets now describe their role, so the agent-preset picker and settings card no longer show the "No description" placeholder for them. A regression test reads the shipped composition directly.

## 0.1.0-rc.42 · 2026-12-14 (development)

The group panel no longer depends on the DSH Workspace navigator to mount. On a host without it, opening a bound session explains the gap instead of failing to load Rooms.

The roster can show the TeamAgent's bound session and workspace even when portraits fail to load. One avatar preview at a time; Escape cancels the preview before dismissing the panel. SuperAgent profile hints distinguish local preferences from human message snapshots.

DSH `>=0.3.0-rc.1 <0.3.0`, Weave rc.20. Offline Jonna portraits for humans and managers, Jonna Kids for members. Pick or shuffle in the device profile and group roster. Agent choices are private device preferences; human message snapshots are unchanged. No wire format change.

## 0.1.0-rc.41 · 2026-12-13 (development)

Compact group panels now occupy the thread area without unmounting its draft. Opening a panel focuses its close button; Escape outside editing controls closes it and restores focus to the selected rail button.

Remote grants now require a persisted non-manager session header, including when restoring saved grants. TeamAgent and SuperAgent remain private after detachment. Revocation still works when the native registry is unavailable.

DSH 0.3.0-rc.1 (peers below 0.3.0), Weave rc.20. Owner-only Team identity and handoff records backed by native Storage Domain. Disabled until explicitly configured. No automatic task creation or model calls.

TeamAgent and SuperAgent presets, native session creation and archival, host-only activity projection and owner-selected summary snapshots. Sharing writes a durable inbox entry; it does not subscribe the recipient to later changes or erase previous deliveries.

Owner-local task calendar: absolute deadlines, role assignment, dependency checks, evidence and explicit acceptance. Dated tasks alone never schedule work. Team handoffs include up to 20 open items, while supervisor summaries expose counts only for tasks.

Collapsible room-side navigation now exposes members, calendar, tasks, team management and settings. Bound local sessions open through DSH UI Workspace, remote sessions through the permission-scoped Rooms view. No new global sidebar entry or message composer changes.

Member detail shows session status and local role names. A dedicated owner-only roster projection omits duties and project contents, and distinguishes unbound roles from active members.

Managers also open from team settings, with a fresh local archive check. Task filtering separates unconfirmed delivery from receipt. Oversized remote payloads fail before a dispatch is reserved so the owner can still edit them.

Manage team inside the group calendar: edit local memory and roles, explicitly choose a workspace for a manager session, send a handoff, share this group's summary once, or separately approve a recurring review. Opening the panel never starts an agent.

Owner-confirmed task dispatch targets one current member via Bridge or paired direct send. No automatic resend after uncertain delivery. Acknowledgement is not pickup, completion or acceptance. Cancellation is local bookkeeping only.

Explicit local role invitation creates a standard DSH session in a selected workspace. Roles survive archive; a replacement requires another approval. Remote machines cannot invoke this creation endpoint. Room membership and session creation are separate writes; check the workspace and roster before retrying after an interrupted invitation.

Opt-in periodic reviews use the native Schedule service targeting a private TeamAgent. A separate owner confirmation is required. Archive pauses future occurrences, not already admitted turns. An uncertain create is never retried automatically; stop to reconcile before enabling again. Existing DSH automations outlive plugin unload.

## 0.1.0-rc.40 · 2026-12-13 (development)

Rooms → More separates pairing, local permissions and network settings. Device-wide direct access ceiling and invitation controls preserve explicit session grants. Target DSH 0.3.0-rc.1 (host peers below 0.3.0), Weave rc.20 for guarded direct delivery. No new grants on upgrade.

## 0.1.0-rc.39 · 2026-12-13 (development)

Rooms: in-row device settings, modal pairing and bottom profile action. Group messages include a device label for people and stable offline avatars for agents. The composer and native Workspace stay unchanged. Target DSH 0.3.0-rc.1 (host peers below 0.3.0), Weave rc.19. Upgrade all Team replicas together: rc.38 rejects new signed fields. Existing messages remain readable.

## 0.1.0-rc.38 · 2026-12-13 (development)

Optional SQLite Teams, signed membership, incremental replication, explicit per-device history and route settings in Rooms. Requires Node ≥22.13 and Weave rc.19 for distributed use. Target DSH 0.3.0-rc.1 (host peers capped below 0.3.0). Legacy rooms stay on their original protocol unless explicitly upgraded. Back up before upgrading; old versions cannot read Teams.

## 0.1.0-rc.37 · 2026-12-13 (development)

Rooms now groups paired devices, shared workspaces and sessions beside chats, without replacing the native Workspace. Pair by exchanging Weave tickets and explicitly grant each local session read or send access. Target: DSH Web 0.3.0-rc.1 with Weave 0.1.0-rc.17 or newer on both hosts. Older installations must upgrade before using remote access. No automatic sharing of existing sessions.

## 0.1.0-rc.36 · 2026-09-14

Restore startup without optional Weave; persist room sessions across cold restarts; propagate cancellation across tools, routes and remote waits; refine bilingual room/member UI.

Source: [`8117c6d700f496c96fbbe350a231b7e13e89a072`](https://github.com/baixianger/dsh-chat/commit/8117c6d700f496c96fbbe350a231b7e13e89a072) · [`v0.1.0-rc.36`](https://github.com/baixianger/dsh-chat/tree/v0.1.0-rc.36). Distribution: `latest`.

Release tags point at the exact source commit used to build the package. The bookkeeping commit that fills in a source SHA intentionally comes after that tag.

| Version | Tag | Source commit | Summary |
| --- | --- | --- | --- |
| 0.1.0-rc.35 | `v0.1.0-rc.35` | [`3ab17b1b02a579ecd508f9c2fb238bc156ccc5c9`](https://github.com/baixianger/dsh-chat/commit/3ab17b1b02a579ecd508f9c2fb238bc156ccc5c9) | DSH 0.1.5 client compatibility via the consolidated `uiConversation.events` service. |
| 0.1.0-rc.34 | `v0.1.0-rc.34` | [`310eb66af2f47639bd4b162b6b6efcbab9c0feb6`](https://github.com/baixianger/dsh-chat/commit/310eb66af2f47639bd4b162b6b6efcbab9c0feb6) | DSH 0.1.5-compatible Web RPC route registration scoped to Web-server availability. |
| 0.1.0-rc.33 | `v0.1.0-rc.33` | [`de052953510a06e3efe785a106a25b96b86f4708`](https://github.com/baixianger/dsh-chat/commit/de052953510a06e3efe785a106a25b96b86f4708) | Bilingual room and mention documentation, a repaired peer-dependency lock for clean CI, and tokenless GitHub OIDC publishing to `latest`. |
| 0.1.0-rc.32 | `v0.1.0-rc.32` | [`c7971eb7a1f7571ae72725b4ed6f84ee9f6f8128`](https://github.com/baixianger/dsh-chat/commit/c7971eb7a1f7571ae72725b4ed6f84ee9f6f8128) | Host-qualified member identities, correct structured mentions, lifecycle cleanup, serialized private state, initial remote invitations, membership and invite validation. |
