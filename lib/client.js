window.__ModuleLoader__.load({
  id: "dsh-chat",
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
    const React = require("react");
    const { UserMessageBubble, MarkdownText, StateDot, SegmentedTabs } = require("@deepseek-ai/dsh-client-ui-primitives/client");
    const h = React.createElement;
    const inject = ["slots", "connection", "sessions", "workspaces", "uiWorkspace", "locale", "shortcuts"];
    const NS = "dsh-chat";
    const dictionaries = {
  "zh": {
    "brand":"chatrooms", "chatRoom":"聊天室", "navShare":"共享与权限", "navNetwork":"网络与连接", "profileDetails":"个人信息", "welcomeTitle":"来，开一间聊天室", "welcomeHint":"起个名字，聚上几个人，从一句 hi 开始。", "welcomePlaceholder":"给这间聊天室起个名字…", "pairedMachines":"已配对机器", "teamAgentsTitle":"TeamAgent 目录", "teamAgentsList":"当前 TeamAgent 地址", "teamAgentsRootHint":"新建的 TeamAgent 使用这个目录。仅在没有 TeamAgent 时可更改。", "teamAgentsRootLocked":"已有 TeamAgent，根目录不能更改。", "chooseDirectory":"选择目录",
    "avatarShuffle":"随机", "avatarMine":"我的头像", "avatarLocal":"仅在本机的这个群中显示", "avatarEdit":"更换头像",
    "agendaFilter":"任务状态", "agendaUnconfirmed":"送达待核实", "routines":"Routine", "worklogs":"工作日志", "routineAdd":"添加 Routine", "routineTitle":"名称", "routineTime":"时间", "routineDays":"重复", "routineDaily":"每天", "routineWeekdays":"工作日", "routineDetails":"要做什么", "routinePending":"待确认", "routineConfirm":"确认", "routineDelete":"删除",
    "bindingStatus":"会话状态", "roleAwaiting":"待绑定角色",
    "addMember":"添加成员", "addExisting":"添加已有会话", "addByRole":"按角色新建成员", "memberLost":"会话已失效", "memberRehost":"立即重建", "memberLostHint":"下次 @ 或派发任务时自动重建。", "managerLostHint":"下次 @、Routine 或 Webhook 时自动重建。",
    "groupRail":"群工具栏", "groupTasks":"任务", "openBound":"打开会话", "boundArchived":"已归档", "boundRestricted":"此设备未开放访问", "boundSession":"绑定会话", "closePane":"收起侧栏", "openUnavailable":"当前 DSH 版本不提供会话导航；请从左侧工作区打开此会话。",
    "createRoleSession":"创建成员并邀请", "roleSessionHint":"在成员页点「+」按角色新建成员。会话失效后会在下次 @ 或派发任务时自动重建。", "roleSessionConfirm":"确认创建并邀请", "chooseRole":"选择未绑定角色",
    "assignTo":"派发给群成员", "assignConfirm":"确认把任务发给该成员？可能启动模型。", "assignSend":"确认派发", "assignUnknown":"未确认送达，请与成员核实。不会自动重发。", "assignAck":"已送达，待成员接手",
    "webhooksTitle":"Webhook", "noWebhooks":"还没有 Webhook。", "newWebhook":"新建 Webhook", "webhookName":"名称", "webhookSource":"来源", "webhookTarget":"目标", "webhookMode":"模式", "hookWake":"唤醒", "hookSilent":"静默", "webhookCreated":"复制给外部系统；关闭后不再显示。", "webhookRemove":"移除 Webhook", "overview":"概览", "machines":"机器", "recentWork":"近期工作", "documents":"文档", "noDocuments":"还没有文档。", "memory":"记忆", "teamManage":"团队管理", "sessions":"会话", "projects":"项目", "noShareableSessions":"此项目没有会话。", "projectManage":"团队管理", "projectBack":"返回日历", "projectName":"管理员名称", "projectSummary":"项目摘要", "projectDecisions":"内部决策", "projectSave":"保存项目", "projectRole":"角色名称", "projectDuty":"职责", "projectAdd":"添加角色", "projectMemory":"项目记忆与角色", "projectPending":"请先保存或撤销编辑。", "projectUndo":"撤销编辑",
    "managerNew":"创建 TeamAgent 会话", "managerAwait":"待绑定", "managerInject":"交接当前版本", "managerStop":"解除绑定", "managerHelp":"交接写入会话历史但不启动模型；解除绑定保留历史。", "managerWorkspace":"新会话工作区", "managerPick":"选择工作区", "managerReview":"周期协调", "managerMinutes":"间隔（分钟）", "managerApprove":"我授权定期调用模型，可能产生费用。", "managerStart":"开启周期协调", "managerPause":"停止后续协调", "managerCheck":"请在 DSH 自动化页核对后重试。", "managerActive":"协调已开启", "managerSaved":"已保存", "managerSent":"已写入会话，未启动模型", "managerTurns":"已结束回合数",
    "agendaToday":"今天",
    "agenda":"群日历", "agendaEnable":"启用本机项目记录", "agendaIntro":"仅本机群主可见。",
    "agendaViewWeek":"周", "agendaViewMonth":"月", "agendaWeek":"本周", "agendaPrev":"上一周", "agendaNext":"下一周", "agendaAll":"全部任务", "agendaEmpty":"没有符合条件的任务", "agendaAdd":"添加任务", "agendaEdit":"编辑任务", "agendaSave":"保存任务", "agendaDue":"截止时间（本地）", "agendaTitle":"任务名称", "agendaDetails":"任务说明", "agendaNone":"未设置", "agendaRole":"负责角色", "agendaNeeds":"前置任务", "agendaRefresh":"刷新", "agendaClose":"关闭日历", "agendaNote":"提交凭据或阻塞原因", "agendaInvalid":"请检查本地时间，所选时刻可能不存在。",
    "planned":"待办", "workingTask":"进行中", "submitted":"待验收", "accepted":"已验收", "blockedTask":"阻塞", "cancelledTask":"已取消", "dispatched":"已派发",
    "moveWorking":"开始处理", "moveBlocked":"标记阻塞", "moveSubmitted":"提交验收", "moveAccepted":"确认验收", "moveCancelled":"取消任务", "movePlanned":"移回待办", "agendaOverdue":"已逾期", "agendaReturn":"退回处理",
    "distributed": "分布式 Team", "enableTeam": "启用分布式 Team", "syncTeam": "立即同步",
    "teamHint": "需要 Weave；已授权设备须互相配对。",
    "teamBlocked": "此房间已有远程成员，无法直接升级。请另建分布式 Team。",
    "teamRecent": "近期同步成功", "teamPending": "待确认设备", "teamRevoked": "此设备的授权已撤销，只能查看本地副本。",
    "shareHistory": "同时分享加入前的聊天记录", "historyHint": "按设备而非会话授权。已收到的副本无法远程删除。", "historyShared": "此设备已加入，同一设备的会话共用历史授权。",
    "copy": "复制", "copied": "已复制", "notes": "脚注",
    "devices": "设备", "pair": "配对新设备", "refresh": "刷新设备", "online": "在线", "search": "搜索房间、设备或会话", "searchQuick": "快速搜索", "searchEmpty": "输入以搜索聊天室、设备和已共享的会话。", "searchNoMatches": "没有匹配结果。", "searchShortcut": "搜索聊天室",
    "more": "更多", "localPermissionsTitle": "本机权限设置", "networkTitle": "网络与连接",
    "relayMode": "中继模式", "pairedCount": "已配对设备", "irohSelected": "当前选择 Iroh 的设备", "listeners": "本机监听地址", "noListeners": "暂无私网监听地址。", "noInterface": "没有可用监听地址", "pairNetworkHint": "如需开启 Bonjour 或更改私网线路，请前往「更多 → 网络与连接」。",
    "capNone": "本机已关闭会话直连。群聊中的 @ 仍可唤醒已获授权的会话。", "capRead": "本机限制直连为只读。群聊中的 @ 仍可唤醒已获授权的会话。", "capSend": "本机允许直连读写，实际权限不超过下方的会话授权。", "capInvites": "本机不接受新的跨设备入群邀请。", "capUnknown": "暂时无法确认本机权限。下方仅显示设备授权上限。",
    "hostNameLabel": "设备名称", "paired": "已配对", "pairHint": "在两台设备上互换配对码，或使用公钥和私网地址。请通过可信渠道核对设备身份。会话需另行授权。",
    "ticket": "本机配对码", "otherTicket": "对方的配对码或旧版 Iroh 票据", "trust": "信任这台设备", "untrust": "解除配对", "confirm": "确认解除配对并撤销共享？",
    "codeHint": "配对码含设备 ID、Iroh 票据和已启用的私网地址。只发给可信对象。", "invalidKey": "请填写完整的 64 位十六进制公钥。", "invalidIP": "请填写局域网或 Tailscale 的私网 IP 地址。", "invalidPort": "端口范围为 1 至 65535。",
    "localRoutes": "本机线路与发现", "lan": "局域网", "routesHint": "保存后，局域网和 Tailscale 会在各自选中的私网接口上监听。Bonjour 仅限局域网，会广播本机公钥。",
    "saved": "已保存", "reloadRoutes": "刷新线路与发现", "publicKey": "本机公钥", "routeList": "设备线路", "activeRoute": "使用中", "inactiveRoute": "未使用",
    "directPair": "使用公钥和私网地址配对", "addRoute": "添加私网线路", "directTrust": "信任此公钥并配对", "peerKey": "对方的完整公钥", "peerAddress": "局域网或 Tailscale IP", "peerPort": "端口", "addedRoute": "已添加私网线路",
    "discovered": "Bonjour 发现的设备，点击仅填入地址和公钥", "noneFound": "暂未发现匹配的设备。", "verifyKey": "我已通过可信渠道核对对方的完整公钥指纹。",
    "share": "向这台设备共享本机会话", "sharePermissions": "共享与权限", "localCap": "本机上限", "noProjects": "暂无项目", "none": "不共享", "read": "只读", "sendAccess": "读取并发消息", "shareHint": "共享会暴露最近的对话内容。允许发消息还可能唤醒 Agent 并执行任务。",
    "invite": "邀请加入聊天室", "chooseRoom": "选择聊天室", "sent": "已投递", "assistant": "助手", "user": "用户", "back": "返回列表", "noShared": "对方还没有共享会话。", "noWeave": "设备功能需要启用 Weave。", "recent": "最近的对话", "shared": "已共享", "notPaired": "尚未配对设备。",
    "you": "你",
    "policyDirect": "其他设备直连本机会话",
    "policyNote": "这里设置权限上限。每台设备仍需单独授权；放宽限制会恢复原有授权。",
    "policyOff": "禁止直连", "policyOffHint": "隐藏本机工作区和会话，禁止读取记录或私发消息。",
    "policyRead": "最多只读", "policyReadHint": "仅可查看已授权会话及其近期消息，不能发送。",
    "policyGrants": "按设备授权", "policyGrantsHint": "只有获得发送权限的设备才能向指定会话发送消息。",
    "policyInvites": "允许其他设备邀请本机 Agent 入群",
    "policyGroupHint": "仅限已获发送授权的会话。关闭后拒绝新邀请，不影响已有群的同步和授权范围内的 @ 提及。",
    "policyUnavailable": "无法读取本机权限，请重新打开设置。",
    "settingsTitle": "设置", "profileOpen": "个人资料", "profileName": "显示名称", "profileDevice": "设备名称", "profileAvatar": "选择头像", "profileSave": "保存", "profileNote": "这台设备的名称，也会显示在已配对机器列表和今后的聊天消息中。", "person": "用户", "unknownOrigin": "来源未知", "agentLabel": "Agent",
    "session": "会话",
    "idle": "空闲",
    "running": "运行中",
    "waking": "唤醒中…",
    "offline": "离线",
    "hostOffline": "主机离线",
    "archived": "已归档",
    "missing": "不存在",
    "connecting": "连接中…",
    "unknown": "未知",
    "thisHost": "本机",
    "roomSettings": "聊天设置",
    "deviceSettings": "设备设置", "profileTitle": "个人资料", "closeDialog": "关闭",
    "roomMessages": "聊天消息",
    "startConversation": "开始聊天",
    "staleSelection": "所选成员已离线或离开，请重新选择。",
    "closeSettings": "关闭聊天设置",
    "members": "成员",
    "removeMember": "移出聊天",
    "noMembers": "尚未添加成员。",
    "addSession": "添加会话",
    "addHint": "依次选择主机、工作区和会话。已归档的工作区和会话不会显示。",
    "lookingHosts": "正在查找配对主机…",
    "host": "主机",
    "workspace": "工作区",
    "remote": "远程",
    "searchSessions": "搜索此工作区中的会话",
    "availableSessions": "可添加的会话",
    "noMatching": "没有匹配的会话。",
    "allMembers": "此工作区的所有会话都已加入。",
    "noWorkspaces": "暂无包含会话的活跃工作区。",
    "noRemote": "暂无可连接的远程主机，请前往「更多 → 配对新设备」。",
    "mentionSession": "提及会话",
    "mentionHint": "提及会话以发送通知",
    "send": "发送聊天消息",
    "message": "发送消息至",
    "roomMembers": "位成员",
    "woven": "跨主机",
    "mention": "提及",
    "loadingMessages": "正在读取聊天记录…",
    "working": "处理中…",
    "hostMembership": "成员由此聊天的主机管理。",
    "rooms": "聊天室", "teamSettingsTitle": "Team", "teamAgentsRoot": "根目录",
    "noRooms": "还没有聊天室。",
    "roomMemberCount": "位成员",
    "newRoom": "新建聊天室",
    "newRoomPlaceholder": "给房间起个名字",
    "deleteRoom":"删除群", "deleteRoomConfirm":"删除这个群？", "agendaClearDay":"清除日期", "roomMemberOne":"位成员", "moreMembers":"更多成员",
    "cancel": "取消"
  },
  "en": {
    "brand":"chatrooms", "chatRoom":"Chat Room", "navShare":"Sharing", "navNetwork":"Network", "profileDetails":"Personal details", "welcomeTitle":"Start a room", "welcomeHint":"Give it a name, bring a few people in, and just say hi.", "welcomePlaceholder":"Name this room…", "pairedMachines":"Paired machines", "teamAgentsTitle":"TeamAgent directory", "teamAgentsList":"Current TeamAgent locations", "teamAgentsRootHint":"Used for new TeamAgents. Only editable while none exists.", "teamAgentsRootLocked":"TeamAgents exist, so the root directory cannot be changed.", "chooseDirectory":"Choose directory",
    "avatarShuffle":"Randomize", "avatarMine":"My avatar", "avatarLocal":"Shown in this group on this device only", "avatarEdit":"Change avatar",
    "agendaFilter":"Task status", "agendaUnconfirmed":"Unconfirmed delivery", "routines":"Routines", "worklogs":"Worklogs", "routineAdd":"Add routine", "routineTitle":"Title", "routineTime":"Time", "routineDays":"Repeat", "routineDaily":"Every day", "routineWeekdays":"Weekdays", "routineDetails":"What to do", "routinePending":"Pending", "routineConfirm":"Confirm", "routineDelete":"Delete",
    "bindingStatus":"Session status", "roleAwaiting":"Unbound roles",
    "addMember":"Add member", "addExisting":"Add an existing session", "addByRole":"New member for a role", "memberLost":"Session lost", "memberRehost":"Rebuild now", "memberLostHint":"Rebuilt on the next @mention or task.", "managerLostHint":"Rebuilt on the next @mention, routine or webhook.",
    "groupRail":"Group tools", "groupTasks":"Tasks", "openBound":"Open session", "boundArchived":"Archived", "boundRestricted":"Not shared with this device", "boundSession":"Bound session", "closePane":"Collapse sidebar", "openUnavailable":"This DSH version has no session navigator. Open the session from the workspace list.",
    "createRoleSession":"Create and invite member", "roleSessionHint":"Use + on the members tab to create a member for a role. A lost session is rebuilt on the next @mention or task.", "roleSessionConfirm":"I approve creating and inviting this member", "chooseRole":"Choose an unbound role",
    "assignTo":"Assign to a group member", "assignConfirm":"Confirm sending the task to this member? This may run the model.", "assignSend":"Confirm dispatch", "assignUnknown":"Delivery unconfirmed. Check with the member. No automatic retry.", "assignAck":"Delivered, awaiting pickup",
    "webhooksTitle":"Webhook", "noWebhooks":"No webhooks yet.", "newWebhook":"New webhook", "webhookName":"Name", "webhookSource":"Source", "webhookTarget":"Target", "webhookMode":"Mode", "hookWake":"Wake", "hookSilent":"Silent", "webhookCreated":"Copy it to the external system; it is shown only now.", "webhookRemove":"Remove webhook", "overview":"Overview", "machines":"Machines", "recentWork":"Recent work", "documents":"Documents", "noDocuments":"No documents yet.", "memory":"Memory", "teamManage":"Manage team", "sessions":"Sessions", "projects":"Projects", "noShareableSessions":"No sessions in this project.", "projectManage":"Manage team", "projectBack":"Back to calendar", "projectName":"Manager name", "projectSummary":"Project summary", "projectDecisions":"Internal decisions", "projectSave":"Save project", "projectRole":"Role name", "projectDuty":"Responsibilities", "projectAdd":"Add role", "projectMemory":"Project memory and roles", "projectPending":"Save or discard edits first.", "projectUndo":"Discard edits",
    "managerNew":"Create TeamAgent session", "managerAwait":"Unbound", "managerInject":"Send current snapshot", "managerStop":"Unbind session", "managerHelp":"Handoff writes to session history without running the model; unbinding keeps it.", "managerWorkspace":"Workspace for new sessions", "managerPick":"Choose workspace", "managerReview":"Periodic coordination", "managerMinutes":"Interval in minutes", "managerApprove":"I authorize recurring model calls (may cost).", "managerStart":"Enable periodic reviews", "managerPause":"Stop future reviews", "managerCheck":"Check DSH automations, then retry.", "managerActive":"Periodic reviews enabled", "managerSaved":"Saved", "managerSent":"Added to session without starting the model", "managerTurns":"Ended turns",
    "agendaToday":"Today",
    "agenda":"Group calendar", "agendaEnable":"Enable local project records", "agendaIntro":"Only the local owner can see this.",
    "agendaViewWeek":"Week", "agendaViewMonth":"Month", "agendaWeek":"This week", "agendaPrev":"Previous week", "agendaNext":"Next week", "agendaAll":"All tasks", "agendaEmpty":"No matching tasks", "agendaAdd":"Add task", "agendaEdit":"Edit task", "agendaSave":"Save task", "agendaDue":"Due (local time)", "agendaTitle":"Task title", "agendaDetails":"Details", "agendaNone":"Not set", "agendaRole":"Assigned role", "agendaNeeds":"Prerequisites", "agendaRefresh":"Refresh", "agendaClose":"Close calendar", "agendaNote":"Evidence or blocker", "agendaInvalid":"Check the local time. That time may not exist.",
    "planned":"Planned", "workingTask":"In progress", "submitted":"In review", "accepted":"Accepted", "blockedTask":"Blocked", "cancelledTask":"Cancelled", "dispatched":"Dispatched",
    "moveWorking":"Start work", "moveBlocked":"Mark blocked", "moveSubmitted":"Submit for review", "moveAccepted":"Accept work", "moveCancelled":"Cancel task", "movePlanned":"Return to plan", "agendaOverdue":"Overdue", "agendaReturn":"Return for revision",
    "distributed": "Distributed Team", "enableTeam": "Enable distributed Team", "syncTeam": "Sync now",
    "teamHint": "Requires Weave; authorized devices must pair with each other.",
    "teamBlocked": "This room already has remote members. Create a new distributed Team instead.",
    "teamRecent": "Devices synced recently", "teamPending": "Devices awaiting confirmation", "teamRevoked": "Access revoked. This device’s copy is read-only.",
    "shareHistory": "Include messages from before joining", "historyHint": "Access applies to the whole device, not one session. Received copies cannot be deleted remotely.", "historyShared": "This device already joined. Its sessions share the same history access.",
    "copy": "Copy", "copied": "Copied", "notes": "Footnotes",
    "devices": "Devices", "pair": "Pair device", "refresh": "Refresh devices", "online": "Online", "search": "Search rooms, devices or sessions", "searchQuick": "Quick search", "searchEmpty": "Type to search rooms, devices, and shared sessions.", "searchNoMatches": "No matches.", "searchShortcut": "Search ChatRooms",
    "more": "More", "localPermissionsTitle": "Local permissions", "networkTitle": "Network & connections",
    "relayMode": "Relay mode", "pairedCount": "Paired devices", "irohSelected": "Devices with Iroh selected", "listeners": "Local listening addresses", "noListeners": "No private listeners.", "noInterface": "No listening address available", "pairNetworkHint": "To enable Bonjour or change private routes, go to More → Network & connections.",
    "capNone": "Direct session access is off. Group @mentions can still wake authorized sessions.", "capRead": "Direct access is limited to reading. Group @mentions can still wake authorized sessions.", "capSend": "This device allows reading and sending, subject to the session grants below.", "capInvites": "New room invitations from other devices are blocked.", "capUnknown": "Local permissions unavailable. The grants below show upper limits only.",
    "hostNameLabel": "Device name", "paired": "Paired", "pairHint": "Exchange pairing codes on both devices, or use a public key and private address. Verify identity over a trusted channel. Share sessions separately.",
    "ticket": "This device’s pairing code", "otherTicket": "Other device’s pairing code or legacy Iroh ticket", "trust": "Trust this device", "untrust": "Unpair device", "confirm": "Unpair and revoke sharing?",
    "codeHint": "The code contains your device ID, Iroh ticket and enabled private addresses. Only send it to trusted people.", "invalidKey": "Enter the full 64-digit hexadecimal public key.", "invalidIP": "Enter a private LAN or Tailscale IP address.", "invalidPort": "Enter a port from 1 to 65535.",
    "localRoutes": "Local routes and discovery", "lan": "LAN", "routesHint": "Saving enables listeners on the selected LAN and Tailscale private interfaces. Bonjour requires LAN and broadcasts this device’s public key.",
    "saved": "Saved", "reloadRoutes": "Refresh routes and discovery", "publicKey": "This device’s public key", "routeList": "Device routes", "activeRoute": "In use", "inactiveRoute": "Not in use",
    "directPair": "Pair by public key and private address", "addRoute": "Add private route", "directTrust": "Trust this key and pair", "peerKey": "Other device’s full public key", "peerAddress": "LAN or Tailscale IP", "peerPort": "Port", "addedRoute": "Private route added",
    "discovered": "Bonjour devices. Select one to fill in its address and key only.", "noneFound": "No matching devices discovered yet.", "verifyKey": "I verified the full public key fingerprint over a trusted channel.",
    "share": "Share local sessions with this device", "sharePermissions": "Sharing & permissions", "localCap": "Local limits", "noProjects": "No projects", "none": "Not shared", "read": "Read only", "sendAccess": "Read and send", "shareHint": "Sharing reveals recent conversation text. Sending can also wake the agent and run tasks.",
    "invite": "Invite to room", "chooseRoom": "Choose a room", "sent": "Delivered", "assistant": "Assistant", "user": "User", "back": "Back to list", "noShared": "No sessions shared by this device yet.", "noWeave": "Enable Weave to use devices.", "recent": "Recent conversation", "shared": "Shared", "notPaired": "No paired devices yet.",
    "you": "You",
    "policyDirect": "Direct access to sessions on this device",
    "policyNote": "This limit applies to every device. Individual grants are still required and take effect again when you relax the limit.",
    "policyOff": "Block direct access", "policyOffHint": "Hide workspaces and sessions. Block history reads and direct messages.",
    "policyRead": "Read only", "policyReadHint": "Show only shared sessions and their recent messages. Block sending.",
    "policyGrants": "Use per-device grants", "policyGrantsHint": "Only devices with send access can message the specified sessions.",
    "policyInvites": "Allow other devices to invite local agents to rooms",
    "policyGroupHint": "Requires a send grant for that session. Turning this off blocks new invitations, not sync or authorized mentions in existing rooms.",
    "policyUnavailable": "Could not load permissions. Reopen settings to try again.",
    "settingsTitle": "Settings", "profileOpen": "Personal profile", "profileName": "Display name", "profileDevice": "Device name", "profileAvatar": "Choose avatar", "profileSave": "Save", "profileNote": "This device's name. It is also shown in paired-device lists and new chat messages.", "person": "Member", "unknownOrigin": "Unknown device", "agentLabel": "Agent",
    "session": "Session",
    "idle": "Idle",
    "running": "Running",
    "waking": "Waking…",
    "offline": "Offline",
    "hostOffline": "Host offline",
    "archived": "Archived",
    "missing": "Missing",
    "connecting": "Connecting…",
    "unknown": "Unknown",
    "thisHost": "This host",
    "roomSettings": "Room settings",
    "deviceSettings": "Device settings", "profileTitle": "Profile", "closeDialog": "Close",
    "roomMessages": "Room messages",
    "startConversation": "Start the conversation",
    "staleSelection": "A selected member left or went offline. Select again.",
    "closeSettings": "Close room settings",
    "members": "Members",
    "removeMember": "Remove from room",
    "noMembers": "No members yet.",
    "addSession": "Add session",
    "addHint": "Choose a host, then a workspace, then a session. Archived workspaces and sessions stay hidden.",
    "lookingHosts": "Looking for paired hosts…",
    "host": "Host",
    "workspace": "Workspace",
    "remote": "Remote",
    "searchSessions": "Search sessions in this workspace",
    "availableSessions": "Available sessions",
    "noMatching": "No matching sessions.",
    "allMembers": "All sessions in this workspace are already members.",
    "noWorkspaces": "No active workspaces with sessions.",
    "noRemote": "No remote hosts are reachable. Go to More → Pair device.",
    "mentionSession": "Mention a session",
    "mentionHint": "Mention a session to notify it",
    "send": "Send room message",
    "message": "Message",
    "roomMembers": "room members",
    "woven": "Woven",
    "mention": "Mention",
    "loadingMessages": "Loading messages…",
    "working": "Working…",
    "hostMembership": "Membership is managed by this room’s host.",
    "rooms": "Rooms", "teamSettingsTitle": "Team", "teamAgentsRoot": "Root directory",
    "noRooms": "No rooms yet.",
    "roomMemberCount": "members",
    "newRoom": "New room",
    "newRoomPlaceholder": "Name this room",
    "deleteRoom":"Delete room", "deleteRoomConfirm":"Delete this room?", "agendaClearDay":"Clear day", "roomMemberOne":"member", "moreMembers":"More members",
    "cancel": "Cancel"
  }
};
    /** Host route the room UI posts to; under `/api`, the path Connection fences. */
    const SETTINGS_PATH = "/api/dsh-chat";

    function result(value) {
      if (!value?.ok) throw new Error(value?.error?.message ?? "DSH Chat request failed");
      return value.value;
    }

    /**
     * Post one endpoint to the host's `/api/dsh-chat` Fetch route.
     *
     * The route lives under `/api`, the single path Connection mounts and fences
     * for browser callers, and answers an `{ ok, value | error }` envelope; a
     * per-plugin RPC channel is not served by this deployment. The envelope is
     * returned whole because `result` owns unwrapping it.
     */
    async function postSettings(endpoint, args, signal, path = SETTINGS_PATH) {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        signal: AbortSignal.any([AbortSignal.timeout(35_000), ...(signal ? [signal] : [])]),
        body: JSON.stringify({ endpoint, args })
      });
      if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
      const envelope = await response.json();
      if (envelope?.ok !== true) throw new Error(envelope?.error?.message ?? "DSH Chat request failed");
      return envelope;
    }

    /**
     * Resolve the room node for one conversation owner.
     *
     * On the current client the chat nodes live in the Session's `chat`
     * Conversation view target, reached through the Conversation binding;
     * older runtimes published them on the Session snapshot itself, which
     * stays as the fallback.
     */
    function memberReference(member) {
      return member.kind === "remote"
        ? `remote:${encodeURIComponent(member.hostId)}:${encodeURIComponent(member.sessionId)}`
        : `session:${encodeURIComponent(member.sessionId)}`;
    }

    function runtimeState(value) {
      return value?.state ?? (value?.running === true ? "idle" : value?.running === false ? "offline" : "unknown");
    }

    function ensureStyles() {
      if (typeof document === "undefined" || document.querySelector('style[data-plugin-css="dsh-chat/controls"]')) return;
      const style = document.createElement("style");
      style.dataset.plugin = "dsh-chat";
      style.dataset.pluginCss = "dsh-chat/controls";
      style.textContent = `
        /* Rooms UI — styled against DSH's own components so the panel reads as part
           of the harness rather than as a guest. Values mirror:
           sidebar .newSession (38px elevated button), ui-workspace .sessionRow
           (md radius, hover/selected fill), composer .card (panel radius, input-major,
           soft elevation). */
        .dshChatRooms { display: grid; grid-template-columns: 288px minmax(0, 1fr); height: 100%; min-height: 0; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); }
        /* SidebarRoot is a sibling, not an ancestor: inherit shell variables when available. */
        .dshChatRoomsRail { --inline: var(--dsh-sidebar-inline-padding, 8px); --row: var(--dsh-sidebar-row-padding, 12px); --gap: var(--dsh-sidebar-label-gap, 6px); --inset: var(--dsh-sidebar-paint-inset, 3px); display: flex; flex-direction: column; box-sizing: border-box; padding: 6px var(--inline); min-height: 0; min-width: 0; border-inline-end: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-specific-sidebar-fill); font-size: 14px; }
        .dshChatRoomsBrand { display:flex; align-items:center; gap:5px; flex:none; height:60px; padding:0 calc(var(--row) - 4px); color:var(--dsw-alias-label-primary); font-size:18px; font-weight:600; line-height:24px; letter-spacing:.04em; white-space:nowrap; user-select:none; }
        .dshChatRoomsBrandMark { flex:none; color:var(--dsw-alias-label-primary); }
        .dshChatRoomsBrandBadge { display:inline-flex; align-items:center; height:16px; margin-inline-start:1px; padding:0 4px; border-radius:2px; background:var(--dsw-alias-label-primary); color:var(--dsw-alias-label-primary-inverted,var(--dsw-alias-bg-base)); font-size:9px; font-weight:700; line-height:16px; letter-spacing:.04em; }
        .dshChatRoomsHead { display: flex; align-items: center; gap: 4px; height: 36px; box-sizing: border-box; padding-inline: var(--row) 1px; margin: 0; color: var(--dsw-alias-label-tertiary); }
        .dshChatRoomsTitle { margin: 0 auto 0 -1px; font-size: 12px; font-weight: 500; line-height: 17px; }
        .dshChatRoomsHead .dshChatIconButton { width: 28px; height: 28px; padding: 0; }
        .dshChatRoomsRail > :is(.dshChatRoomsNew,.dshChatRoomsCompose,.dshChatInput) { flex: none; width: auto; margin: 0 calc(var(--inset) + 1px) 6px; }
        .dshChatRoomsCount { color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 17px; font-variant-numeric: tabular-nums; }
        .dshChatRoomsNew { box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 6px; height: 38px; margin: 0 10px 10px; padding: 8px 12px; border: .5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-md); background: var(--dsw-alias-button-elevated-fill); color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; font-weight: 500; line-height: 22px; cursor: pointer; transition: background .15s ease; }
        .dshChatRoomsNew:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatRoomsNew:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
        .dshChatRoomsCompose { display: flex; align-items: center; gap: 6px; margin: 0 10px 10px; }
        .dshChatRoomsList { flex: 1; min-height: 0; overflow: auto; padding: 0; }
        .dshChatRoomRow { display: flex; align-items: center; gap: var(--gap); width: 100%; height: 32px; box-sizing: border-box; margin: 0; padding: 0 8px; padding-inline-start: calc(var(--row) - var(--inset) + var(--indent, 0px)); border: 0; border-inline: var(--inset) solid transparent; border-radius: var(--dsw-radius-md); background: transparent; background-clip: padding-box; color: inherit; font: inherit; text-align: start; cursor: pointer; }
        .dshChatRoomRow:hover, .dshChatRoomRow[aria-current="true"] { background-color: var(--dsw-alias-interactive-bg-hover); }
        .dshChatRoomRow > :first-child { flex: none; width: 16px; height: 20px; display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-tertiary); }
        .dshChatRoomRow > .dshChatRoomName { flex: 1; margin-inline-end: 12px; font-weight: 400; }
        .dshChatRoomsRail summary { list-style: none; }
        .dshChatRoomsRail summary::-webkit-details-marker { display:none; }
        .dshChatRoomsRail details[open] > summary svg { transform: rotate(90deg); }
        .dshChatRoomsRail .dshChatHint { padding: 4px var(--row); overflow-wrap: anywhere; }
        .dshChatDeviceGroup { position: relative; --control: 32px; }
        .dshChatDeviceGroup > details > summary { width: 100%; padding-inline-end: 2px; min-height: var(--control); }
        .dshChatRoomsFoot > .dshChatIconButton:focus-visible, .dshChatDialog .dshChatIconButton:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
        .dshChatRoomsFoot { position: relative; flex: none; display: flex; align-items: center; gap: 4px; padding-block: 6px 4px; }
        .dshChatRoomsFoot > .dshChatRoomRow { flex: 1; min-width: 0; height: 34px; }
        .dshChatRoomsFoot .dshChatRoomRow > :first-child { color: var(--dsw-alias-label-secondary); }
        .dshChatRoomsFoot .dshChatRoomRow[aria-expanded=true], .dshChatRoomsFoot .dshChatRoomRow:active { background-color: var(--dsw-alias-interactive-bg-hover); }
        .dshChatRoomsFoot .dshChatRoomRow:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
        .dshChatMoreMenu { position: absolute; z-index: 1; inset-inline: var(--inset); inset-block-end: 100%; max-height: calc(100dvh - 80px); overflow: auto; padding: 5px; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); box-shadow: var(--dsw-elevation-panel); }
        .dshChatMoreMenu .dshChatRoomRow { min-height: 36px; gap: 10px; height: auto; padding-block: 6px; }
        .dshChatMoreMenu .dshChatRoomName { white-space: normal; overflow-wrap: anywhere; margin-inline-end: 0; }
        .dshChatPolicyLimit { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; }
        .dshChatDialog { width: min(560px, calc(100vw - 24px)); max-width: none; max-height: min(760px, calc(100dvh - 32px)); box-sizing: border-box; padding: 0; margin: auto; overflow: hidden; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-panel); box-shadow: var(--dsw-elevation-panel); font-size: 14px; line-height: 1.5; }
        .dshChatDialog[open] { display: flex; flex-direction: column; }
        .dshChatSettingsDialog[open] { display: block; }
        .dshChatSettingsDialog { width: min(824px, calc(100vw - 48px)); height: min(800px, calc(100dvh - 48px)); max-height: none; border: 0; background: var(--dsw-alias-bg-layer-2); box-shadow: var(--dsw-elevation-prominent); }
        .dshChatSettings { display: grid; grid-template: "title header" auto "nav body" minmax(0,1fr) / 212px minmax(0,1fr); height: 100%; min-height: 0; }
        .dshChatSettingsTitle { grid-area: title; padding: 22px 12px 8px 24px; color: var(--dsw-alias-label-primary); font-size: 16px; font-weight: 500; line-height: 24px; }
        .dshChatSettingsHeader { grid-area: header; display: flex; justify-content: flex-end; align-items: flex-start; gap: 8px; box-sizing: border-box; height: 54px; padding: 20px 14px 8px 10px; }
        .dshChatSettingsClose { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-primary); cursor: pointer; }
        .dshChatSettingsClose:hover { background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatSettingsClose:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
        .dshChatSettingsNav { grid-area: nav; display: flex; flex-direction: column; min-width: 0; min-height: 0; padding: 10px 12px 0; overflow-y: auto; }
        .dshChatSettingsNavList { display: flex; flex-direction: column; gap: 4px; min-height: 0; overflow-y: auto; }
        .dshChatSettingsNavItem { box-sizing: border-box; display: flex; align-items: center; gap: 8px; width: 100%; height: 40px; padding: 9px 16px 9px 12px; border: 0; border-radius: var(--dsw-radius-md); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; font-weight: 400; line-height: 22px; text-align: start; cursor: pointer; }
        .dshChatSettingsNavItem:hover { background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatSettingsNavItem[aria-current=true] { background: var(--dsw-specific-sidebar-nav-item-active, var(--dsw-alias-interactive-bg-hover)); }
        .dshChatSettingsNavItem:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
        .dshChatSettingsNavIcon { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 16px; height: 16px; color: var(--dsw-alias-label-secondary); }
        .dshChatSettingsNavItem[aria-current=true] .dshChatSettingsNavIcon { color: var(--dsw-alias-label-primary); }
        .dshChatSettingsNavLabel { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dshChatSettingsBody { grid-area: body; min-width: 0; min-height: 0; }
        .dshChatSettingsContent { box-sizing: border-box; display: flex; flex-direction: column; gap: 28px; height: 100%; min-height: 0; padding: 8px 24px 24px; overflow-y: auto; }
        .dshChatSettingsContentTitle { margin: 0 0 -4px; color: var(--dsw-alias-label-primary); font-size: 18px; font-weight: 500; line-height: 28px; }
        .dshChatSettingsGroup { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
        .dshChatSettingsGroupTitle { margin: 0; color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 500; line-height: 22px; }
        .dshChatSettingsCard { min-width: 0; padding: 0 16px; border: .5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2)); border-radius: var(--dsw-radius-xl); background: var(--dsw-alias-settings-card-fill, transparent); }
        .dshChatSettingsStack { display: flex; flex-direction: column; gap: 28px; min-width: 0; }
        .dshChatSettingsForm { display: flex; flex-direction: column; }
        .dshChatSettingsRow { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 16px 0; border-bottom: .5px solid var(--dsw-alias-border-l2); min-width: 0; }
        .dshChatSettingsRow:last-child { border-bottom: 0; }
        .dshChatSettingsRowText { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; padding-right: 48px; box-sizing: border-box; }
        .dshChatSettingsRowTitle { color: var(--dsw-alias-label-primary); font-size: 14px; font-weight: 400; line-height: 22px; }
        .dshChatSettingsRowDescription { color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 400; line-height: 18px; }
        .dshChatSettingsRowControl { display: flex; align-items: center; gap: 8px; flex: none; max-width: 100%; }
        .dshChatSettingsField { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
        .dshChatSettingsRowControl .dshChatInput { width: 200px; height: 36px; box-sizing: border-box; padding: 0 14px; border: 0; border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; line-height: 22px; }
        .dshChatSettingsRowControl .dshChatInput:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
        .dshChatSettingsButton { flex: none; min-width: 72px; min-height: 36px; padding: 0 14px; border: 0; border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; font-weight: 400; line-height: 22px; white-space: nowrap; text-align: center; cursor: pointer; }
        .dshChatSettingsButton:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatSettingsButton:disabled { opacity: .45; cursor: default; }
        .dshChatSettingsButton:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
        .dshChatSaveState { min-height: 18px; margin: 0; padding-bottom: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
        .dshChatProfileActions { display: flex; gap: 8px; justify-content: flex-end; padding: 16px 0; }
        .dshChatProfileActions .dshChatRoomsNew { margin: 0; width: auto; padding-inline: 16px; }
        .dshChatProfileActions button[type=submit] { min-width: 72px; text-align: center; background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }
        .dshChatSettingsDirectoryRow { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 0; border-bottom: .5px solid var(--dsw-alias-border-l2); min-width: 0; }
        .dshChatSettingsDirectoryRow:last-child { border-bottom: 0; }
        .dshChatSettingsDirectoryRow > span { flex: none; color: var(--dsw-alias-label-primary); font-size: 13px; }
        .dshChatSettingsDirectoryRow > code { min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; overflow-wrap: anywhere; }
        .dshChatSettingsContent .dshChatProfile { max-width: 520px; }
        .dshChatSettingsCard.dshChatProfile { display: flex; flex-direction: column; gap: 0; max-width: none; padding: 0 16px; }
        .dshChatSettingsAvatarBlock { padding: 16px 0; border-bottom: .5px solid var(--dsw-alias-border-l2); }
        .dshChatSettingsAvatarBlock .dshChatPortraitLine { padding-bottom: 8px; }
        .dshChatSettingsAvatarBlock .dshChatPortraitLine strong { color: var(--dsw-alias-label-primary); font-size: 14px; font-weight: 400; line-height: 22px; }
        .dshChatSettingsAvatarBlock .dshChatAvatars { margin-top: 0; }
        .dshChatSettingsCard .dshChatMentionChip { height: 36px; padding: 0 14px; border: 0; border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 22px; white-space: nowrap; }
        .dshChatSettingsCard .dshChatMentionChip:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
        .dshChatSettingsCard .dshChatDevice { display: flex; flex-direction: column; gap: 0; }
        .dshChatSettingsCard .dshChatDevice > * { min-width: 0; margin: 0; padding: 16px 0; border-bottom: .5px solid var(--dsw-alias-border-l2); }
        .dshChatSettingsCard .dshChatDevice > *:last-child { border-bottom: 0; }
        .dshChatSettingsCard .dshChatDevice > .dshChatSettingsRow { align-items: center; }
        .dshChatSettingsCard .dshChatDevice > label { gap: 8px; }
        .dshChatSettingsDescription { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
        .dshChatSettingsContent .dshChatDevice .dshChatInput { border: 0; border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-module-platform); font-size: 14px; line-height: 22px; }
        .dshChatSettingsContent .dshChatDevice > label > .dshChatInput { min-height: 36px; }
        .dshChatSettingsContent .dshChatDevice .dshChatRoutes > strong { font-size: 13px; font-weight: 500; line-height: 22px; }
        .dshChatCodeField { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
        .dshChatCodeBox { position: relative; display: flex; width: 100%; min-width: 0; }
        .dshChatCodeBox > textarea { width: 100%; box-sizing: border-box; padding: 12px 48px 12px 12px; }
        .dshChatCodeCopy { position: absolute; top: 8px; right: 8px; display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; padding: 0; }
        .dshChatCodeCopy:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
        .dshChatDirectoryField { position: relative; display: flex; flex: none; width: 200px; }
        .dshChatDirectoryField .dshChatInput { width: 100%; padding-right: 42px; }
        .dshChatDirectoryPick { position: absolute; top: 4px; right: 4px; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; color: var(--dsw-alias-label-secondary); }
        .dshChatDirectoryPick:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
        .dshChatSearchDialog { width: min(620px, calc(100vw - 24px)); max-width: none; max-height: min(560px, calc(100dvh - 64px)); box-sizing: border-box; margin: 12vh auto auto; padding: 0; overflow: hidden; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-panel); box-shadow: var(--dsw-elevation-panel); font-size: 14px; line-height: 1.5; }
        .dshChatSearchDialog::backdrop { background: color-mix(in srgb, black 20%, transparent); }
        .dshChatSearchField { display: flex; align-items: center; gap: 10px; min-height: 56px; box-sizing: border-box; padding: 0 16px; border-bottom: .5px solid var(--dsw-alias-border-l2); }
        .dshChatSearchGlyph { display: inline-flex; flex: none; color: var(--dsw-alias-label-tertiary); }
        .dshChatSearchInput { flex: 1; min-width: 0; height: 54px; padding: 0; border: 0; outline: none; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 16px; line-height: 24px; }
        .dshChatSearchInput::placeholder { color: var(--dsw-alias-label-tertiary); }
        .dshChatSearchKbd { flex: none; min-width: 28px; padding: 2px 6px; box-sizing: border-box; border: 0; border-radius: 6px; background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; line-height: 18px; text-align: center; white-space: nowrap; }
        .dshChatSearchResults { max-height: min(420px, calc(100dvh - 180px)); overflow: auto; padding: 8px; }
        .dshChatSearchGroup { padding: 8px 10px 4px; color: var(--dsw-alias-label-tertiary); font-size: 11px; font-weight: 500; line-height: 17px; }
        .dshChatSearchResult { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; box-sizing: border-box; padding: 6px 10px; border: 0; border-radius: 10px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; text-align: start; cursor: pointer; }
        .dshChatSearchResult:hover, .dshChatSearchResultActive { background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatSearchResult:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
        .dshChatSearchResultIcon { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 20px; height: 20px; color: var(--dsw-alias-label-tertiary); font-size: 14px; }
        .dshChatSearchResultText { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
        .dshChatSearchResultTitle { font-size: 14px; line-height: 22px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dshChatSearchResultMeta { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dshChatSearchMessage { margin: 0; padding: 24px 18px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
        .dshChatDialog::backdrop { background: color-mix(in srgb, black 32%, transparent); }
        .dshChatDialogHead { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex: none; padding: 12px 12px 12px 20px; border-block-end: 1px solid var(--dsw-alias-border-l2); }
        .dshChatDialogHead > .dshChatIconButton { width: 32px; height: 32px; font-size: 20px; }
        .dshChatDialogBody { min-height: 0; padding: 20px; overflow: auto; overscroll-behavior: contain; overflow-wrap: anywhere; }
        .dshChatShare { display: flex; flex-direction: column; gap: 28px; min-height: 0; }
        .dshChatShareBlock { padding: 0; border: 0; border-bottom: .5px solid var(--dsw-alias-border-l2); border-radius: 0; }
        .dshChatShareBlock:last-child { border-bottom: 0; }
        .dshChatShareBlock > summary { display: flex; align-items: center; gap: 12px; padding: 16px 0; cursor: pointer; list-style: none; font-size: 14px; line-height: 22px; }
        .dshChatShareBlock > summary::-webkit-details-marker { display: none; }
        .dshChatShareBlock > summary::before { content: '›'; color: var(--dsw-alias-label-tertiary); transition: transform .15s; }
        .dshChatShareBlock[open] > summary::before { transform: rotate(90deg); }
        .dshChatShareBlock > summary strong { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
        .dshChatShareBlock > summary:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; border-radius: 4px; }
        .dshChatShareBlock > .dshChatShareBody { padding-bottom: 16px; }
        .dshChatShareCount { flex: none; font-size: 11px; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
        .dshChatSharePath { display: block; font-size: 11px; line-height: 17px; color: var(--dsw-alias-label-tertiary); overflow-wrap: anywhere; }
        .dshChatShareSessions { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
        .dshChatShareSessions li { font-size: 13px; line-height: 20px; overflow-wrap: anywhere; }
        .dshChatShareBody { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
        .dshChatShareBody label.dshChatAccess { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 36px; }
        .dshChatShareBody .dshChatAccess select { width: auto; min-width: 150px; flex: none; }
        .dshChatAgenda { width:min(660px,calc(100vw - 24px)); }
        .dshChatAgenda .dshChatDialogBody { display:grid; gap:16px; grid-template-columns:minmax(0,1fr); }
        .dshChatAgenda nav,.dshChatAgenda .actions { display:flex; align-items:center; flex-wrap:wrap; gap:6px; }
        .dshChatAgendaFilter { display:flex; align-items:center; gap:8px; }
        .dshChatAgendaFilter select { flex:1; min-width:0; }
        .dshChatPaneHead { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px; }
        .dshChatPaneHead strong { font-size:13px; line-height:20px; font-weight:600; }
        .dshChatAgenda button { font:inherit; font-size:13px; min-height:32px; border:0; border-radius:var(--dsw-radius-sm); padding:4px 10px; cursor:pointer; color:inherit; background:var(--dsw-alias-bg-layer-2); }
        .dshChatAgenda button:hover:enabled { background:var(--dsw-alias-border-l2); }
        .dshChatAgenda button:disabled { opacity:.55; cursor:default; }
        .dshChatAgenda button[aria-pressed=true],.dshChatAgenda button.primary:enabled { background:var(--dsw-alias-button-primary-fill); color:var(--dsw-alias-label-primary-foreground); }
        .dshChatAgenda :focus-visible { outline:2px solid currentColor; outline-offset:2px; }
        .dshChatAgenda .week { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:4px; }
        .dshChatAgenda .week button { display:grid; gap:2px; padding:6px 0; font-variant-numeric:tabular-nums; }
        .dshChatAgenda .week b { font-size:17px; }
        .dshChatAgenda .week small { min-height:16px; font-size:11px; }
        .dshChatAgenda .week [aria-current=date] b { text-decoration:underline; text-underline-offset:3px; }
        .dshChatAgenda .month { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:4px; }
        .dshChatAgenda .month button { display:grid; gap:2px; padding:6px 0; font-variant-numeric:tabular-nums; }
        .dshChatAgenda .month b { font-size:13px; }
        .dshChatAgenda .month small { min-height:16px; font-size:11px; }
        .dshChatAgenda .month [data-out] { opacity:.45; }
        .dshChatAgenda details { border-block-start:1px solid var(--dsw-alias-border-l2); padding-block:8px; }
        .dshChatAgenda summary { cursor:pointer; padding:6px 0; }
        .dshChatAgenda summary small { display:block; margin-inline-start:18px; color:var(--dsw-alias-label-secondary); }
        .dshChatAgenda form,.dshChatAgenda label { display:grid; gap:6px; min-width:0; }
        .dshChatAgenda form { gap:12px; }
        .dshChatAgenda input,.dshChatAgenda select,.dshChatAgenda textarea { box-sizing:border-box; width:100%; min-width:0; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); color:inherit; font:inherit; padding:8px; border-radius:var(--dsw-radius-sm); }
        .dshChatAgenda p { margin:4px 0; white-space:pre-wrap; }
        .dshChatAgenda .manage { display:grid; gap:12px; min-width:0; }
        .dshChatAgenda .manage details { padding-block:4px; }
        .dshChatAgenda .manage summary { font-weight:600; padding-block:10px; }
        .dshChatAgenda .manage p { font-size:13px; color:var(--dsw-alias-label-secondary); }
        .dshChatAgenda .manage fieldset { display:grid; gap:10px; padding:0; border:0; margin:0; min-width:0; }
        .dshChatAgenda label.approval { grid-template-columns:auto 1fr; align-items:start; }
        .dshChatAgenda input[type=checkbox] { width:18px; height:18px; margin:2px 4px 0 0; }
        @media(pointer:coarse){ .dshChatAgenda button,.dshChatThreadHead .dshChatIconButton { min-width:44px; min-height:44px; } .dshChatAgenda .week button { min-width:0; } }
        @media (pointer: coarse) {
          .dshChatDeviceGroup { --control: 44px; }
          .dshChatDialogHead > .dshChatIconButton, .dshChatRoomsFoot > button, .dshChatMoreMenu .dshChatRoomRow { min-width: 44px; min-height: 44px; }
        }
        .dshChatDevice { display: flex; flex-direction: column; gap: 14px; overflow-wrap: anywhere; }
        .dshChatDevice label, .dshChatDevice form { display: grid; gap: 8px; }
        .dshChatDevice .dshChatRoomsNew { margin: 0; align-self: flex-start; flex: none; }
        .dshChatDevice > * { flex-shrink: 0; min-width: 0; }
        .dshChatDevice :is(textarea, input.dshChatInput) { width: 100%; box-sizing: border-box; min-width: 0; }
        .dshChatDevice textarea.dshChatInput { height: auto; resize: vertical; }
        .dshChatDevice summary { padding: 8px 0; cursor: pointer; font-weight: 500; }
        .dshChatRoutes { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
        .dshChatRoutes :is(p,ul) { margin: 0; padding: 0; list-style: none; font-size: 13px; line-height: 1.5; }
        .dshChatRoutes label.dshChatToggle, .dshChatRouteActions { display: flex; align-items: center; gap: 8px; min-height: 32px; }
        .dshChatRouteActions { flex-wrap: wrap; column-gap: 16px; }
        .dshChatToggle input { flex: none; margin: 0; accent-color: var(--dsw-alias-state-business-primary); }
        .dshChatRoutes button.dshChatRoomsNew { max-width: 100%; min-height: 38px; height: auto; width: fit-content; color: inherit; white-space: normal; }
        .dshChatDevice button:disabled { opacity: .55; cursor: default; }
        .dshChatRoutes button:active:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatDevice :is(summary,input,textarea):focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
        .dshChatAddress { display: grid; grid-template-columns: minmax(0, 1fr) 88px; gap: 12px; align-items: start; }
        .dshChatDevice code { white-space: normal; overflow-wrap: anywhere; user-select: all; }
        .dshChatDevice .dshChatPublicKey { display: grid; gap: 8px; }
        .dshChatHostNameRow { display: flex; align-items: center; gap: 8px; }
        .dshChatHostNameRow .dshChatInput { flex: 1; min-width: 0; }
        .dshChatDeviceName { display: block; font-size: 15px; line-height: 22px; font-weight: 600; }
        @media (pointer: coarse) { .dshChatDevice :is(label.dshChatToggle,button.dshChatRoomsNew,summary) { min-height: 44px; } }
        .dshChatDevice label.dshChatAccess { display: flex; align-items:center; justify-content:space-between; min-height: 36px; }
        .dshChatAccess select { max-width: 50%; }
        .dshChatContent { display:flex; flex-direction: column; min-width:0; min-height:0; }
        .dshChatContent > .dshChatRoomsMain { flex:1; position: relative; }
        .dshChatWelcome { position:relative; display:flex; flex:1; flex-direction:column; align-items:center; justify-content:center; gap:16px; box-sizing:border-box; min-height:0; padding:38px 24px 58px; overflow:hidden; text-align:center; color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-layer-1); }
        .dshChatWelcome::before { content:""; position:absolute; width:min(440px,85vw); aspect-ratio:1; border-radius:50%; background:radial-gradient(circle,color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent) 0,transparent 68%); pointer-events:none; }
        .dshChatWelcome > * { position:relative; z-index:1; }
        .dshChatWelcomeFaces { position:relative; flex:none; width:min(292px,80vw); height:176px; }
        .dshChatWelcomeFace { position:absolute; display:block; width:var(--size); height:var(--size); overflow:hidden; border-radius:30%; transform:rotate(var(--turn)); background:var(--dsw-alias-bg-layer-2); box-shadow:0 0 0 3px var(--dsw-alias-bg-layer-1),0 12px 24px -14px rgba(0,0,0,.5); }
        .dshChatWelcomeFace .dshChatAvatar { display:grid; width:100%; height:100%; border-radius:inherit; font-size:18px; }
        .dshChatWelcomeFace img.dshChatAvatar { display:block; object-fit:cover; }
        .dshChatWelcomeTitle { margin:0; font-size:24px; font-weight:600; line-height:32px; letter-spacing:-.02em; text-wrap:balance; }
        .dshChatWelcomeHint { margin:0; max-width:420px; color:var(--dsw-alias-label-secondary); font-size:14px; line-height:1.55; }
        .dshChatWelcomeForm { display:flex; align-items:center; gap:8px; box-sizing:border-box; width:min(390px,100%); margin-top:4px; padding:6px 6px 6px 16px; border:1px solid var(--dsw-alias-border-l2); border-radius:var(--dsw-radius-panel); background:var(--dsw-specific-input-major); box-shadow:var(--dsw-elevation-soft); }
        .dshChatWelcomeForm:focus-within { border-color:var(--dsw-alias-state-business-primary); box-shadow:var(--dsw-elevation-panel); }
        .dshChatWelcomeInput { flex:1; min-width:0; border:0; outline:0; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:14px; line-height:22px; padding:8px 0; }
        .dshChatWelcomeInput::placeholder { color:var(--dsw-alias-label-tertiary); }
        .dshChatWelcomeSubmit { flex:none; display:inline-flex; align-items:center; justify-content:center; width:32px; height:32px; border:0; border-radius:50%; background:var(--dsw-alias-button-primary-fill); color:var(--dsw-alias-label-primary-foreground); cursor:pointer; }
        .dshChatWelcomeSubmit:hover:not(:disabled) { background:var(--dsw-alias-button-primary-hover); }
        .dshChatWelcomeSubmit:disabled { background:var(--dsw-alias-bg-layer-3); color:var(--dsw-alias-label-tertiary); cursor:default; }
        .dshChatWelcomeSubmit:focus-visible { outline:2px solid var(--dsw-alias-state-business-primary); outline-offset:2px; }
        .dshChatRoomRow.dshChatDeviceRow { cursor:default; }
        .dshChatRoomRow.dshChatDeviceRow:hover { background:transparent; }
        .dshChatBack { display:none; }
        .dshChatRooms { container: rooms / inline-size; }
        @container rooms (max-width: 660px) {
          .dshChatRoomsRail, .dshChatContent { grid-column: 1 / -1; grid-row: 1; }
          .dshChatRoomsRail[data-detail=true], .dshChatRoomsRail[data-detail=false] + .dshChatContent { display:none; }
          .dshChatBack { display:flex; margin-top:6px; align-self:flex-start; }
        }
        .dshChatRoomRow:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -1px; }
        .dshChatRoomAvatar { width: 28px; height: 28px; flex: none; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; font-size: 11px; font-weight: 600; letter-spacing: .01em; color: var(--dsw-alias-label-primary-bluish, var(--dsw-alias-label-primary)); }
        .dshChatRoomBody { min-width: 0; display: grid; gap: 1px; }
        .dshChatRoomName { font-size: 14px; line-height: 20px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dshChatRoomMeta { font-size: 12px; line-height: 16px; color: var(--dsw-alias-label-tertiary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dshChatRoomBadge { flex: none; padding: 1px 7px 0; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 17px; }
        .dshChatRoomsEmpty { margin: 6px 8px; padding: 22px 14px; border: .5px dashed var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); color: var(--dsw-alias-label-tertiary); font-size: 13px; line-height: 20px; text-align: center; }
        .dshChatRoomsMain { min-width: 0; min-height: 0; display: flex; }
        .dshChatRoomsMain .dshChatTabsWrap { flex:none; display:flex; flex-direction:column; width:clamp(340px,34%,460px); min-height:0; border-inline-start:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); }
        .dshChatTabsBar { flex:none; display:flex; align-items:center; gap:6px; padding:8px 10px; border-bottom:1px solid var(--dsw-alias-border-l2); }
        .dshChatTabsBar > .dshChatIconButton { margin-inline-start:auto; }
        .dshChatDialog label.dshChatToggle { display:flex; align-items:flex-start; gap:8px; font-size:13px; line-height:1.5; color:var(--dsw-alias-label-secondary); }
        .dshChatDialog label.dshChatToggle input { flex:none; margin:2px 0 0; width:17px; height:17px; accent-color:var(--dsw-alias-state-business-primary); }
        .dshChatTabPanel { flex:1; display:flex; flex-direction:column; min-height:0; min-width:0; }
        .dshChatRoomsMain .dshChatTabPanel > .dshChatSide, .dshChatRoomsMain .dshChatTabPanel > .dshChatConfig { flex:1; width:auto; min-width:0; min-height:0; border-inline-start:0; }
        .dshChatTabPanel > .dshChatSide > .dshChatDialogHead, .dshChatTabPanel > .dshChatConfig > .dshChatConfigHead { display:none; }
        .dshChatRoomsMain .dshChatSide { flex:none; display:flex; flex-direction:column; width:clamp(340px,34%,460px); min-height:0; border-inline-start:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); font-size:14px; color:var(--dsw-alias-label-primary); }
        .dshChatSide .dshChatDialogBody { padding:14px; }
        .dshChatSide .dshChatDialogHead { min-height:44px; padding:8px 14px; }
        .dshChatSide details { overflow-wrap:anywhere; }
        .dshChatSide dl { display:grid; grid-template-columns:auto minmax(0,1fr); gap:8px 12px; font-size:13px; }
        .dshChatSide dt { color:var(--dsw-alias-label-secondary); }
        .dshChatSide dd { margin:0; overflow-wrap:anywhere; }
        @container rooms (max-width: 1020px) {
          .dshChatRoomsMain:has(> .dshChatTabsWrap) > .dshChatThread { display:none; }
          .dshChatRoomsMain > .dshChatTabsWrap { flex:1; min-width:0; width:auto; border-inline-start:0; }
          .dshChatRoomsMain .dshChatTabPanel > .dshChatSide, .dshChatRoomsMain .dshChatTabPanel > .dshChatConfig { flex:1; min-width:0; width:auto; border-inline-start:0; }
        }
        .dshChatThread { flex: 1; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
        .dshChatThreadHead { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 13px 22px; border-bottom: 1px solid var(--dsw-alias-border-l2); }
        .dshChatRoomHead { display: flex; flex-direction: column; gap: 6px; padding: 10px 20px 8px; border-bottom: .5px solid var(--dsw-alias-border-l3); flex: none; }
        .dshChatHeadRow { display: flex; align-items: center; gap: 10px; min-height: 30px; min-width: 0; }
        .dshChatRoomHead .dshChatThreadTitle { font-size: 20px; line-height: 28px; font-weight: 600; }
        .dshChatHeadRow .dshChatThreadMeta { margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .dshChatHeadRow > .dshChatMentionChip { margin-inline-start: auto; }
        .dshChatHeadMembers { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; min-height: 26px; }
        .dshChatMemberChip { display: inline-flex; align-items: center; gap: 6px; max-width: 190px; height: 26px; padding: 0 10px 0 3px; border-radius: 999px; border: .5px solid var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; cursor: pointer; }
        .dshChatMemberChip:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
        .dshChatMemberChip .dshChatAvatar, .dshChatMemberMenuItem .dshChatAvatar { inline-size: 20px; block-size: 20px; border-radius: 50%; font-size: 9px; flex: none; }
        .dshChatMemberChip > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dshChatMemberMenuWrap { position: relative; }
        .dshChatMemberMenu { position: absolute; top: calc(100% + 6px); left: 0; z-index: 30; min-width: 200px; max-width: 280px; padding: 4px; display: flex; flex-direction: column; gap: 2px; border-radius: var(--dsw-radius-md); border: .5px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); box-shadow: var(--dsw-elevation-panel); }
        .dshChatMemberMenuItem { display: flex; align-items: center; gap: 8px; text-align: start; border: 0; background: transparent; color: inherit; font: inherit; font-size: 13px; padding: 6px 8px; border-radius: var(--dsw-radius-sm); cursor: pointer; }
        .dshChatMemberMenuItem:hover { background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatMemberMenuItem > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dshChatMemberMenuSep { height: 1px; background: var(--dsw-alias-border-l2); margin: 3px 4px; }
        .dshChatThreadTitle { margin: 0; font-size: 15px; line-height: 22px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dshChatThreadMeta { margin: 1px 0 0; font-size: 12px; line-height: 17px; color: var(--dsw-alias-label-tertiary); }
        .dshChatStream { flex: 1; min-height: 0; overflow: auto; padding: 18px 22px; display: grid; gap: 16px; align-content: start; }
        .dshChatStream.dshChatTimeline { grid-template-columns: minmax(0,1fr); gap: 0; padding: 14px 0 20px; }
        .dshChatTimeline > .dshChatHint { padding: 4px 22px; }
        .dshChatMsg { display: grid; grid-template-columns: 38px minmax(0,1fr); column-gap: 11px; row-gap: 2px; padding: 9px clamp(12px, 2vw, 22px); align-items: start; }
        .dshChatMsg:hover { background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatAvatar { inline-size: 38px; block-size: 38px; display: grid; place-items: center; object-fit: cover; border-radius: 9px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 600; }
        .dshChatMsg > .dshChatAvatar { grid-row: 1 / span 2; margin-top: 2px; }
        .dshChatMsgHead { display: flex; align-items: center; gap: 2px 8px; }
        .dshChatMsgAuthor { font-size: 15px; line-height: 21px; font-weight: 650; color: var(--dsw-alias-label-primary); }
        .dshChatMsgTime { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
        .dshChatOrigin { display: inline-flex; align-items: center; gap: 4px; max-width: min(100%, 28ch); font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
        .dshChatOrigin svg { flex: none; }
        .dshChatOrigin bdi { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .dshChatAgentLabel { font-size: 11px; line-height: 16px; font-weight: 500; border-radius: 4px; padding: 0 5px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
        .dshChatMsg .dshChatRoomBadge { max-width: 100%; box-sizing: border-box; white-space: normal; }
        .dshChatMsg > .dshChatMsgText { grid-column: 2; font-size: 15px; line-height: 1.5; }
        .dshChatIconButton.dshChatProfileButton { width: 32px; height: 32px; padding: 2px; }
        .dshChatProfileButton .dshChatAvatar { width: 28px; height: 28px; border-radius: 50%; }
        .dshChatProfile { display:grid; gap:16px; font-size:14px; }
        .dshChatProfile label { display:grid; gap:6px; }
        .dshChatPolicy fieldset { border:0; margin:0; padding:0; min-width:0; }
        .dshChatPolicy legend { padding:0; font-weight:600; }
        .dshChatPolicy p:not([role=alert]), .dshChatPolicy small { display:block; font-size:13px; line-height:1.5; color:var(--dsw-alias-label-secondary); margin:3px 0 0; }
        .dshChatPolicy fieldset > p:not([role=alert]) { margin-bottom:8px; }
        .dshChatPolicy label { display:flex; gap:10px; align-items:flex-start; cursor:pointer; padding:10px 8px; margin-inline:-8px; border-radius:var(--dsw-radius-md); }
        .dshChatPolicy label:hover { background:var(--dsw-alias-interactive-bg-hover); }
        .dshChatPolicy label:focus-within { outline:2px solid var(--dsw-alias-state-business-primary); }
        .dshChatPolicy label input { flex:none; margin:2px 0 0; width:17px; height:17px; accent-color:var(--dsw-alias-state-business-primary); }
        .dshChatPolicy label b { font-weight:550; }
        .dshChatPolicyGroup { border-top:1px solid var(--dsw-alias-border-l2); padding-top:10px; }
        .dshChatProfilePreview { display:flex; align-items:center; gap:12px; overflow-wrap:anywhere; }
        .dshChatProfilePreview > .dshChatAvatar { width:54px; height:54px; flex:none; border-radius:14px; }
        .dshChatAvatars { display:grid; grid-template-columns:repeat(auto-fit,minmax(42px,1fr)); gap:6px; margin-top:10px; }
        .dshChatPortraitLine { display:flex; align-items:center; gap:10px; min-width:0; }
        .dshChatPortraitLine > .dshChatAvatar { flex:none; }
        .dshChatPortraitLine > button { margin-inline-start:auto; }
        .dshChatSide .dshChatPortraitLine small { margin:2px 0 0; }
        .dshChatSide summary.dshChatPortraitLine::after { content:'›'; margin-inline-start:auto; color:var(--dsw-alias-label-secondary); font-size:18px; }
        .dshChatSide details[open] > summary.dshChatPortraitLine::after { transform:rotate(90deg); }
        .dshChatSide .dshChatAvatars { max-height:218px; overflow:auto; padding:4px; }
        .dshChatSide .dshChatAvatars button[aria-pressed=true] { background:none; border-color:var(--dsw-alias-state-business-primary); }
        .dshChatSide .dshChatAvatars button { min-width:0; padding:2px; }
        .dshChatPortraitActions { margin-block:10px; display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
        .dshChatAvatars button { padding:2px; background:none; border:2px solid transparent; border-radius:12px; cursor:pointer; }
        .dshChatAvatars button[aria-pressed=true] { border-color:var(--dsw-alias-state-business-primary); }
        .dshChatAvatars button:hover { background:var(--dsw-alias-interactive-bg-hover); }
        .dshChatAvatars button:focus-visible { outline:2px solid var(--dsw-alias-label-primary); }
        .dshChatAvatars .dshChatAvatar { width:100%; height:auto; aspect-ratio:1; }
        @media (max-width:510px) { .dshChatAvatars { grid-template-columns:repeat(4,minmax(0,1fr)); } }
        .dshChatMsgText { font-size: 14px; line-height: 22px; white-space: pre-wrap; overflow-wrap: anywhere; }
        .dshChatComposerArea { padding: 6px 18px 16px; }
        .dshChatComposerCard { box-sizing: border-box; width: 100%; display: flex; flex-direction: column; gap: 8px; padding: 8px 10px 8px; border-radius: var(--dsw-radius-panel); background: var(--dsw-specific-input-major); box-shadow: var(--dsw-elevation-soft); --dsw-elevation-stroke-color: var(--dsw-alias-border-l2); transition: box-shadow .15s ease; }
        .dshChatComposerCard:focus-within { box-shadow: var(--dsw-elevation-panel); }
        .dshChatMentionBar { display: flex; flex-wrap:wrap; gap: 6px; max-height: 96px; overflow: auto; padding: 2px; }
        .dshChatMentionBar button[aria-pressed=true] { border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-label-primary); background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatMentionBar button:disabled { opacity:.55; cursor:default; }
        .dshChatComposerRow textarea { min-width:0; }
        .dshChatMsg .dshChatMsgHead { flex-wrap:wrap; overflow-wrap:anywhere; }
        .dshChatMentionChip { flex: none; display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 9px; border: .5px solid var(--dsw-alias-border-l2); border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; cursor: pointer; }
        .dshChatMentionChip:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
        .dshChatComposerRow { display: flex; align-items: flex-end; gap: 8px; }
        .dshChatComposerInput { flex: 1; min-height: 48px; max-height: 200px; box-sizing: border-box; padding: 6px 4px; border: 0; outline: none; resize: none; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 14px; line-height: 22px; }
        .dshChatComposerInput::placeholder { color: var(--dsw-alias-label-tertiary); }
        .dshChatSend { flex: none; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 50%; background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); font-size: 15px; cursor: pointer; transition: background .15s ease; }
        .dshChatSend:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
        .dshChatSend:disabled { background: var(--dsw-alias-bg-layer-3); color: var(--dsw-alias-label-tertiary); cursor: default; }
        .dshChatSend:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
        .dshChatIconButton { width: 26px; height: 26px; flex: none; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
        .dshChatIconButton:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
        .dshChatIconButton:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
        .dshChatIconButton:disabled { opacity: .45; cursor: default; }
        .dshChatConfig { width: 320px; flex: none; display: flex; flex-direction: column; min-height: 0; border-left: 1px solid var(--dsw-alias-border-l2); }
        .dshChatDialog > .dshChatConfig { width: 100%; flex: none; border-left: 0; }
        .dshChatConfigHead { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 14px; border-bottom: 1px solid var(--dsw-alias-border-l2); }
        .dshChatConfigTitle { margin: 0; font-size: 13px; line-height: 20px; font-weight: 600; }
        .dshChatConfigBody { flex: 1; min-height: 0; overflow: auto; padding: 14px; display: grid; gap: 18px; align-content: start; }
        .dshChatSectionTitle { margin: 0 0 8px; font-size: 12px; line-height: 17px; font-weight: 500; color: var(--dsw-alias-label-secondary); }
        .dshChatFieldLabel { display: grid; gap: 6px; margin-bottom: 10px; font-size: 12px; line-height: 17px; color: var(--dsw-alias-label-secondary); }
        .dshChatInput, .dshChatSelect { box-sizing: border-box; width: 100%; height: 34px; padding: 0 10px; border: .5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); background: var(--dsw-specific-input-major); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; outline: none; }
        .dshChatInput::placeholder { color: var(--dsw-alias-label-tertiary); }
        .dshChatSelect { cursor: pointer; }
        .dshChatInput:focus-visible, .dshChatSelect:focus-visible { border-color: var(--dsw-alias-state-business-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary) 16%, transparent); }
        .dshChatMemberRow { display: flex; align-items: center; gap: 8px; padding: 5px 6px; border-radius: var(--dsw-radius-sm); }
        .dshChatMemberRow:hover { background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatMemberName { flex: 1; min-width: 0; font-size: 13px; line-height: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dshChatMemberHost { flex: none; font-size: 11px; line-height: 17px; color: var(--dsw-alias-label-tertiary); }
        .dshChatCandidate { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; height: 32px; padding: 0 8px; border: 0; border-radius: var(--dsw-radius-sm); background: transparent; color: inherit; font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
        .dshChatCandidate:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
        .dshChatCandidate:disabled { opacity: .45; cursor: default; }
        .dshChatCandidateName { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dshChatCandidateHint { flex: none; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
        .dshChatHint { margin: 0; font-size: 12px; line-height: 17px; color: var(--dsw-alias-label-tertiary); }
        .dshChatError { margin: 0; font-size: 12px; line-height: 17px; color: var(--dsw-alias-state-error-primary); }
        .dshChatCandidateList { display: grid; gap: 1px; max-height: 240px; overflow: auto; }
`;
      document.head.appendChild(style);
      return () => style.remove();
    }

    function apply(ctx) {
      ctx.effect(ensureStyles, `${NS}: styles`);
      const t = ctx.locale.bind(NS);
      ctx.effect(() => ctx.locale.register(NS, dictionaries), `${NS}: dictionaries`);
    function displayName(value) {
      const id = String(value);
      if (id.startsWith("dsh-chat-room-")) return t("you");
      if (id.startsWith("session-")) return `${t("session")} ${id.slice(8, 12)}`;
      return id;
    }

      const call = async (method, args = {}, signal) => result(await postSettings(method, args, signal));
      const readWorkspaceRows = () => {
        const sessionList = ctx.sessions.list.getSnapshot();
        const workspaceList = ctx.workspaces.list.getSnapshot();
        const archived = new Set(workspaceList.archivedSessionIds ?? []);
        return (workspaceList.items ?? []).filter((workspace) => workspace.archived !== true).map((workspace) => ({
          id: String(workspace.workspaceId), title: workspace.title, path: workspace.path,
          sessions: workspace.sessionIds.map((id) => sessionList.byId[id]).filter((session) => session && !archived.has(session.id))
        })).filter((workspace) => workspace.sessions.length > 0);
      };
      // A room is a first-class left-rail page: its own list, its own conversation,
      // and its own membership configuration. No room pretends to be a Workspace,
      // and no room needs a DSH Session of its own to hold its transcript.
      const ROOM_HUMAN_PREFIX = "dsh-chat-room-";
      const ROOMS_PANEL_ID = "dsh-chat-rooms";

      const roomInitials = (value) => {
        const words = String(value ?? "").trim().split(/[\s_-]+/).filter(Boolean);
        if (words.length === 0) return "?";
        if (words.length > 1) return `${words[0][0]}${words[1][0]}`.toUpperCase();
        const word = words[0];
        // CJK names read better as their first two characters than as one glyph.
        return (/[\u3400-\u9fff]/.test(word) ? word.slice(0, 2) : word.slice(0, 2)).toUpperCase();
      };
      // A per-room tint derived from the id keeps rows distinguishable without
      // introducing colours outside the theme: it is the harness's own business
      // colour mixed over a theme surface.
      const roomTint = (value) => {
        let hash = 0;
        for (const character of String(value)) hash = (hash * 31 + character.charCodeAt(0)) | 0;
        const strength = 10 + (Math.abs(hash) % 3) * 5;
        return { background: `color-mix(in srgb, var(--dsw-alias-state-business-primary) ${strength}%, var(--dsw-alias-bg-layer-2))` };
      };
      function PlusIcon({ size = 15 }) {
        return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", "aria-hidden": true },
          h("path", { d: "M12 5v14M5 12h14" }));
      }
      function SendIcon({ size = 15 }) {
        return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
          h("path", { d: "M12 19V5M6 11l6-6 6 6" }));
      }
      function SearchIcon({ size = 16 }) {
        return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", "aria-hidden": true },
          h("circle", { cx: 11, cy: 11, r: 7 }), h("path", { d: "m20 20-4.2-4.2" }));
      }
      function CopyIcon({ size = 15 }) {
        return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
          h("rect", { x: 8, y: 8, width: 12, height: 12, rx: 2 }), h("path", { d: "M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" }));
      }
      function CheckIcon({ size = 15 }) {
        return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
          h("path", { d: "m5 12.5 4.2 4.2L19 7" }));
      }
      function FolderIcon({ size = 16 }) {
        return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
          h("path", { d: "M3.5 7.5a2 2 0 0 1 2-2h4.2l2 2h6.8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" }));
      }

      const newTeamDevice = (room, hostId) => room?.distributed && !room.hostId && !room.sync?.revoked && hostId !== "local" && !room.members?.some(m => m.kind === "remote" && m.hostId === hostId);
      const historyOption = (room, hostId, checked, setChecked, disabled) => {
        if (!room?.distributed || room.hostId || room.sync?.revoked || hostId === "local") return null;
        if (!newTeamDevice(room, hostId)) return h("p", { className: "dshChatHint" }, t("historyShared"));
        return h("div", { style: { marginBlock: 8 } },
          h("label", null, h("input", { type: "checkbox", disabled, checked, "aria-label": t("shareHistory"), onChange: e => setChecked(e.target.checked) }), " ", t("shareHistory")),
          h("p", { className: "dshChatHint" }, t("historyHint")));
      };

      async function hookApi(endpoint,args={},signal){
        const response=await fetch("/api/dsh-webhooks",{method:"POST",headers:{"content-type":"application/json"},credentials:"same-origin",body:JSON.stringify({endpoint,args}),signal});
        const envelope=await response.json().catch(()=>undefined);
        if(envelope?.ok!==true)throw new Error(envelope?.error?.message??`HTTP ${response.status}`);
        return envelope.value;
      }
      function RoomWebhooks({room}) {
        const [bindings,setBindings]=React.useState(null);
        const [targets,setTargets]=React.useState([]);
        const [exposure,setExposure]=React.useState(null);
        const [busy,setBusy]=React.useState(false);
        const [error,setError]=React.useState("");
        const [created,setCreated]=React.useState(null);
        const [name,setName]=React.useState("");
        const [source,setSource]=React.useState("github");
        const [targetId,setTargetId]=React.useState("");
        const [mode,setMode]=React.useState("wake");
        const load=async(signal)=>{
          try{
            const data=await hookApi("list",{},signal);
            setBindings((data?.bindings??[]).filter(b=>b.target?.kind==="room-member"&&b.target.roomId===room.id));
            setExposure(data?.exposure??null);
            const groups=await hookApi("targets",{},signal);
            const group=(groups?.groups??[]).find(g=>g.kind==="room-member");
            setTargets((group?.items??[]).filter(i=>i.target?.roomId===room.id));
          }catch{ if(!signal?.aborted){ setBindings(null); setTargets([]); setExposure(null); } }
        };
        React.useEffect(()=>{ const ctrl=new AbortController(); void load(ctrl.signal); return ()=>ctrl.abort(); },[room.id]);
        const create=async(event)=>{
          event.preventDefault();
          if(busy||targets.length===0)return;
          const target=(targets.find(t=>t.id===targetId)??targets[0])?.target;
          if(!target)return;
          setBusy(true); setError(""); setCreated(null);
          try{
            const result=await hookApi("create",{name:name.trim()||undefined,source,target,mode,filter:["*"]});
            setCreated({binding:result.binding,secret:result.secret});
            await load();
          }catch(e){setError(String(e?.message??e));}
          finally{setBusy(false);}
        };
        const remove=async id=>{ if(busy)return; setBusy(true); setError(""); try{ await hookApi("remove",{id}); await load(); }catch(e){setError(String(e?.message??e));} finally{setBusy(false);} };
        if(bindings===null) return null;
        const base=typeof exposure?.publicUrl==="string"?exposure.publicUrl.replace(/\/$/,""):"";
        return h("section",{className:"dshChatSettingsGroup"},
          h("h3",{className:"dshChatSettingsGroupTitle"},t("webhooksTitle")),
          h("div",{className:"dshChatSettingsCard",style:{padding:"16px"}},
          bindings.length===0&&h("p",{className:"dshChatHint"},t("noWebhooks")),
          bindings.map(b=>h("div",{key:b.id,className:"dshChatMemberRow"},
            h("span",{className:"dshChatMemberName"},b.name||b.id),
            h("span",{className:"dshChatMemberHost"},`${b.source} · ${b.mode==="silent"?t("hookSilent"):t("hookWake")}`),
            h("button",{type:"button",disabled:busy,className:"dshChatIconButton","aria-label":`${t("webhookRemove")}: ${b.name||b.id}`,onClick:()=>remove(b.id)},"×"))),
          created&&h("div",{style:{display:"grid",gap:6}},
            h("p",{className:"dshChatHint"},t("webhookCreated")),
            h("code",{style:{overflowWrap:"anywhere"}},`${base}/hooks/${created.binding.id}`),
            h("code",{style:{overflowWrap:"anywhere"}},created.secret)),
          targets.length>0&&h("details",null,
            h("summary",null,t("newWebhook")),
            h("form",{onSubmit:create,style:{display:"grid",gap:8}},
              h("label",null,t("webhookName"),h("input",{className:"dshChatInput",value:name,maxLength:80,onChange:e=>setName(e.target.value)})),
              h("label",null,t("webhookSource"),h("select",{className:"dshChatSelect",value:source,onChange:e=>setSource(e.target.value)},["github","linear","generic"].map(item=>h("option",{key:item,value:item},item)))),
              h("label",null,t("webhookTarget"),h("select",{className:"dshChatSelect",value:targetId||targets[0].id,onChange:e=>setTargetId(e.target.value)},targets.map(item=>h("option",{key:item.id,value:item.id},item.label)))),
              h("label",null,t("webhookMode"),h("select",{className:"dshChatSelect",value:mode,onChange:e=>setMode(e.target.value)},h("option",{value:"wake"},t("hookWake")),h("option",{value:"silent"},t("hookSilent")))),
              h("button",{type:"submit",disabled:busy,className:"dshChatMentionChip"},t("newWebhook")))),
          error&&h("p",{className:"dshChatError",role:"alert"},error)));
      }
      function RoomConfig({ room, members, onChanged, onClose, weaveReady, managerRuntime }) {
        const readOnly = Boolean(room.hostId || room.sync?.revoked);
        const hasRemote = members.some(m => m.kind === "remote");
        const [busy, setBusy] = React.useState(false);
        const [error, setError] = React.useState("");
        const [removing, setRemoving] = React.useState(false);
        const removeRoom = async () => {
          if (busy) return;
          setBusy(true); setError("");
          try { await call("deleteRoom", { roomId: room.id }); await onChanged?.(); }
          catch (err) { setError(String(err?.message ?? err)); }
          finally { setBusy(false); }
        };
        const change = async (endpoint) => {
          if (busy || readOnly || (endpoint === "enableTeam" && (hasRemote || !weaveReady || room.distributed))) return;
          setBusy(true); setError("");
          try {
            await call(endpoint, { roomId: room.id });
            await onChanged?.();
          }
          catch (cause) { setError(String(cause?.message ?? cause)); }
          finally { setBusy(false); }
        };
        const remove = (member) => call("removeMember", { roomId: room.id, member: { kind: member.kind, sessionId: member.sessionId, ...(member.kind === "remote" ? { hostId: member.hostId } : {}) } })
          .then(() => onChanged?.()).catch(cause => setError(String(cause?.message ?? cause)));
        const label = (member) => room.hostId || member.kind === "remote" ? member.alias ?? displayName(member.sessionId) : ctx.sessions.list.getSnapshot().byId[member.sessionId]?.displayTitle ?? ctx.sessions.list.getSnapshot().byId[member.sessionId]?.title ?? member.alias ?? displayName(member.sessionId);
        return h("div", { className: "dshChatSettingsStack" },
            error && h("p", { className: "dshChatError", role: "alert" }, error),
            room.hostId && h("p", { className: "dshChatHint" }, t("hostMembership")),
            !readOnly && !room.distributed && h("section", { className: "dshChatSettingsGroup" },
              h("div", { className: "dshChatSettingsCard", style: { padding: "16px" } },
                h("p", { className: "dshChatHint", style: { marginBottom: 8 } }, t(hasRemote ? "teamBlocked" : "teamHint")),
                h("button", { type: "button", className: "dshChatMentionChip", disabled: busy || hasRemote || !weaveReady, onClick: () => change("enableTeam") }, t("enableTeam")))),
            h("section", { className: "dshChatSettingsGroup" },
              h("h3", { className: "dshChatSettingsGroupTitle" }, `${t("members")} · ${members.length}`),
              members.length === 0 && h("p", { className: "dshChatHint" }, t("noMembers")),
              members.length > 0 && h("div", { className: "dshChatSettingsCard" }, members.map((member) => h("div", { key: `${member.kind}:${member.hostId ?? "local"}:${member.sessionId}`, className: "dshChatMemberRow" },
                h("span", { className: "dshChatRoomAvatar", style: roomTint(member.sessionId) }, roomInitials(label(member))),
                h("span", { className: "dshChatMemberName", title: member.sessionId }, label(member)),
                h("span", { className: "dshChatMemberHost" }, member.kind === "remote" ? (member.hostName ?? t("remote")) : t("thisHost")),
                // The TeamAgent's seat follows its session; it cannot be removed by hand.
                !(managerRuntime && member.kind === "session" && member.sessionId === managerRuntime) && h("button", { type: "button", disabled: busy || readOnly, onClick: () => remove(member), className: "dshChatIconButton", "aria-label": `${t("removeMember")}: ${label(member)}` }, "×")
              )))
            ),
            h(RoomWebhooks, { room }),
            !readOnly && h("section", { className: "dshChatSettingsGroup" },
              h("h3", { className: "dshChatSettingsGroupTitle" }, t("deleteRoom")),
              h("div", { className: "dshChatSettingsCard", style: { padding: "16px" } },
                removing
                ? h("div", { style: { display: "grid", gap: 8 } },
                    h("p", null, t("deleteRoomConfirm")),
                    h("div", { style: { display: "flex", gap: 8 } },
                      h("button", { type: "button", disabled: busy, onClick: () => setRemoving(false) }, t("cancel")),
                      h("button", { type: "button", disabled: busy, onClick: removeRoom, style: { color: "var(--dsw-alias-state-danger-primary, red)" } }, t("deleteRoom"))))
                : h("button", { type: "button", className: "dshChatMentionChip", disabled: busy, onClick: () => setRemoving(true) }, t("deleteRoom"))))
        );
      }

      // Static local catalog, shared by every room. No name or seed leaves DSH.
      let avatarRequest;
      const profileListeners = new Set();
      function useCatalog() {
        const [catalog, setCatalog] = React.useState(null);
        React.useEffect(() => {
          let live = true;
          avatarRequest ??= call('avatarCatalog').catch(() => { avatarRequest = undefined; return null; });
          avatarRequest.then(data => { if (live) setCatalog(data); });
          return () => { live = false; };
        }, []);
        return catalog;
      }
      function avatar(catalog, type, index, label) {
        const src = catalog?.[type]?.[index];
        return src ? h('img', { className:'dshChatAvatar', src, alt:'', draggable:false, decoding:'async' })
          : h('span', { className:'dshChatAvatar', 'aria-hidden':true }, roomInitials(label));
      }
      // Random device/session IDs provide the entropy. Freeze this mapping and
      // the first 48 assets so a rename, another room or a restart cannot reroll it.
      function agentIndex(origin, sessionId) {
        let hash = 2166136261;
        for (const char of JSON.stringify([origin, sessionId])) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
        return (hash >>> 0) % 48;
      }
      function useProfile() {
        const [profile, setProfile] = React.useState(null);
        React.useEffect(() => {
          const ctrl = new AbortController();
          const update = p => { ctrl.abort(); setProfile(p); };
          profileListeners.add(update);
          call('humanProfile', {}, ctrl.signal).then(p => { if (!ctrl.signal.aborted) setProfile(p); }).catch(() => {});
          return () => { ctrl.abort(); profileListeners.delete(update); };
        }, []);
        return profile;
      }
      function ProfileButton({ onClick }) {
        const catalog=useCatalog(),profile=useProfile();
        return h('button', { type:'button', 'aria-label':t('profileOpen'), title:t('profileOpen'), 'aria-haspopup':'dialog', onClick, className:'dshChatIconButton dshChatProfileButton' },
          avatar(catalog,'human',profile?.avatar ?? 0,profile?.name || t('you')));
      }
      function LocalPermissions({ close }) {
        const [policy, setPolicy] = React.useState(null);
        const [busy, setBusy] = React.useState(false);
        const [error, setError] = React.useState('');
        const [saved, setSaved] = React.useState(false);
        const busyRef = React.useRef(false);
        const life = React.useRef(null);
        React.useEffect(() => {
          const ctrl = new AbortController(); life.current = ctrl;
          call('localPolicy', {}, ctrl.signal).then(value => {
            if (ctrl.signal.aborted) return;
            if (!['none','read','send'].includes(value?.direct) || typeof value.invites !== 'boolean') {
              setError(t('policyUnavailable')); return;
            }
            setPolicy({ direct:value.direct, invites:value.invites });
          }).catch(() => { if (!ctrl.signal.aborted) setError(t('policyUnavailable')); });
          return () => ctrl.abort();
        }, []);
        if (!policy) return alert(error) || h('p', { role:'status' }, t('working'));
        const save = async next => {
          if (busyRef.current) return;
          busyRef.current = true;
          const { signal } = life.current;
          setBusy(true); setError(''); setSaved(false);
          try {
            await call('setLocalPolicy', next);
            if (!signal.aborted) { setBusy(false); setSaved(true); }
          } catch (err) {
            if (!signal.aborted) { setBusy(false); setError(failure(err)); }
          }
          finally { busyRef.current = false; }
        };
        const change = next => {
          if (busyRef.current) return;
          setPolicy(next); setSaved(false); void save(next);
        };
        const option = (value, label) => h('label', null,
          h('input', { type:'radio', name:'direct', value, checked:policy.direct === value,
            onChange:() => change({ ...policy, direct:value }) }),
          h('span', null, h('b', null, t(label)), h('small', null, t(`${label}Hint`))));
        return h('div', { className:'dshChatProfile dshChatPolicy' },
          h('fieldset', { disabled:busy }, h('legend', null, t('policyDirect')),
            h('p', null, t('policyNote')), option('none','policyOff'), option('read','policyRead'), option('send','policyGrants')),
          h('div', { className:'dshChatPolicyGroup' }, h('label', null,
            h('input', { type:'checkbox', disabled:busy, checked:policy.invites,
              onChange:e => change({ ...policy, invites:e.target.checked }) }),
            h('span', null, h('b', null, t('policyInvites')), h('small', null, t('policyGroupHint'))))),
          alert(error), h('div', { role:'status', className:'dshChatSaveState' }, busy ? t('working') : saved ? t('saved') : '\u00a0'));
      }
      // One place for "which project may this device read or write". Everything is
      // an expandable row: 本机权限 and each project (sessions + per-machine access).
      // Machine trust, routes and unpairing live in the Pair device section.
      function SharePermissions({ devices = [], close, refresh }) {
        const [opened, setOpened] = React.useState('');
        const [grants, setGrants] = React.useState(null);
        const [busy, setBusy] = React.useState(false);
        const [error, setError] = React.useState('');
        React.useEffect(() => {
          const ctrl = new AbortController();
          call('workspaceGrants', {}, ctrl.signal)
            .then(data => { if (!ctrl.signal.aborted) setGrants(data); })
            .catch(err => { if (!ctrl.signal.aborted) setError(failure(err)); });
          return () => ctrl.abort();
        }, []);
        const workspaceList = ctx.workspaces.list.getSnapshot();
        const sessionById = ctx.sessions.list.getSnapshot().byId ?? {};
        const archived = new Set(workspaceList.archivedSessionIds ?? []);
        const projects = (workspaceList.items ?? []).filter(w => w.archived !== true).map(w => ({
          id: String(w.workspaceId), title: w.title, path: w.path,
          sessions: (w.sessionIds ?? []).map(id => sessionById[id]).filter(session => session && !archived.has(session.id))
        }));
        const change = async (hostId, workspaceId, access) => {
          if (busy) return;
          setBusy(true); setError('');
          try { setGrants(await call('setWorkspaceGrant', { hostId, workspaceId, access })); }
          catch (err) { setError(failure(err)); }
          finally { setBusy(false); }
        };
        const toggle = key => event => {
          if (event.currentTarget.open) setOpened(key);
          else if (opened === key) setOpened('');
        };
        const block = (key, summary, body) => h('details', { key, className: 'dshChatShareBlock', open: opened === key, onToggle: toggle(key) },
          h('summary', null, summary),
          opened === key && h('div', { className: 'dshChatShareBody' }, body));
        return h('div', { className: 'dshChatShare' },
          h('section', { className: 'dshChatSettingsGroup' },
            h('h3', { className: 'dshChatSettingsGroupTitle' }, t('localCap')),
            h('div', { className: 'dshChatSettingsCard' }, h(LocalPermissions, {}))),
          h('section', { className: 'dshChatSettingsGroup' },
            h('h3', { className: 'dshChatSettingsGroupTitle' }, `${t('projects')} · ${projects.length}`),
            projects.length === 0 ? h('p', { className: 'dshChatHint' }, t('noProjects'))
              : h('div', { className: 'dshChatSettingsCard' }, projects.map(project => block(`project:${project.id}`,
                [h('strong', null, project.title), h('span', { className: 'dshChatShareCount' }, String(project.sessions.length))],
                !grants ? h('p', { role: 'status' }, t('working'))
                  : [project.path && h('small', { className: 'dshChatSharePath' }, project.path),
                      devices.length === 0 ? h('p', { className: 'dshChatHint' }, t('notPaired'))
                        : devices.map(item => {
                            const access = grants.find(g => g.hostId === item.hostId && g.workspaceId === project.id)?.access ?? 'none';
                            return h('label', { key: item.hostId, className: 'dshChatAccess' },
                              h('span', null, item.hostName),
                              h('select', { className: 'dshChatInput', disabled: busy, value: access, onChange: e => void change(item.hostId, project.id, e.target.value) },
                                ['none', 'read', 'send'].map(value => h('option', { key: value, value }, t(value === 'send' ? 'sendAccess' : value)))));
                          })])),)),
          alert(error));
      }
      function portraitPicker(catalog,type,label,value,choose,busy,prefix=label) {
        const count=catalog?.[type]?.length??0;
        return h('div',{className:'dshChatSettingsAvatarBlock'},h('div',{className:'dshChatPortraitLine'},avatar(catalog,type,value,label),h('strong',{className:'dshChatSettingsRowTitle'},label),
          h('button',{type:'button',className:'dshChatMentionChip',disabled:busy||count<2,'aria-label':`${t('avatarShuffle')} · ${label}`,
            onClick:()=>choose((value+1+Math.floor(Math.random()*(count-1)))%count)},t('avatarShuffle'))),
          h('div',{className:'dshChatAvatars',role:'group','aria-label':label},Array.from({length:count},(_,i)=>
            h('button',{key:i,type:'button','aria-label':`${prefix} ${i+1}`,'aria-pressed':value===i,disabled:busy,onClick:()=>choose(i)},avatar(catalog,type,i,String(i+1))))));
      }
      function LocalProfile({ close }) {
        const catalog = useCatalog();
        const [profile,setProfile] = React.useState(null), [busy,setBusy] = React.useState(false), [error,setError] = React.useState('');
        const [done,setDone] = React.useState(false);
        const [baseline,setBaseline] = React.useState(null);
        const busyRef = React.useRef(false);
        const life = React.useRef(null);
        React.useEffect(() => {
          const ctrl = new AbortController(); life.current = ctrl;
          call('humanProfile', {}, ctrl.signal).then(p => {
            if (!ctrl.signal.aborted) { setProfile(p); setBaseline(p); }
          }).catch(e => { if (!ctrl.signal.aborted) setError(failure(e)); });
          return () => ctrl.abort();
        }, []);
        if (!profile) return alert(error) || h('p',{role:'status'},t('working'));
        const isDirty = next => Boolean(baseline && next && (
          next.avatar !== baseline.avatar || next.name !== baseline.name || next.deviceName !== baseline.deviceName));
        const save = async (eventOrNext) => {
          const isFormEvent = typeof eventOrNext?.preventDefault === "function";
          if (isFormEvent) eventOrNext.preventDefault();
          const next = isFormEvent || !eventOrNext ? profile : eventOrNext;
          if (busyRef.current || !isDirty(next)) return;
          busyRef.current = true;
          setBusy(true); setError('');
          const {avatar,name,deviceName} = next, {signal} = life.current;
          try {
            const saved = await call('setHumanProfile',{avatar,name:name.trim(),deviceName:deviceName.trim()},undefined);
            const value = saved ?? {...next, name:name.trim(), deviceName:deviceName.trim()};
            for (const update of profileListeners) update(value);
            if (!signal.aborted) { setProfile(value); setBaseline(value); setBusy(false); setDone(true); }
          } catch (err) { if (!signal.aborted) { setBusy(false); setError(failure(err)); } }
          finally { busyRef.current = false; }
        };
        const input = (key,label,maxLength,description) => h('div',{className:'dshChatSettingsRow'},
          h('div',{className:'dshChatSettingsRowText'},
            h('label',{className:'dshChatSettingsRowTitle',htmlFor:`dshChatProfile_${key}`},t(label)),
            description&&h('span',{className:'dshChatSettingsRowDescription'},description)),
          h('div',{className:'dshChatSettingsRowControl'},
            h('input',{id:`dshChatProfile_${key}`,className:'dshChatInput', 'aria-label':t(label), maxLength, value:profile[key], disabled:busy,
              onChange:e=>{setProfile({...profile,[key]:e.target.value});setDone(false);}})));
        return h('form',{className:'dshChatProfile dshChatSettingsCard',onSubmit:save},
          portraitPicker(catalog,'human',t('avatarMine'),profile.avatar,avatar=>{
            setProfile({...profile,avatar}); setDone(false);
          },busy,t('profileAvatar')),
          input('name','profileName',80),input('deviceName','profileDevice',80,t('profileNote')),alert(error),
          h('div',{className:'dshChatProfileActions'},action('cancel',close,busy),
            h('button',{type:'submit',className:'dshChatRoomsNew',disabled:busy || done || !isDirty(profile)},t(done?'saved':'profileSave'))));
      }
      const localStamp = value => {
        const d = new Date(value);
        return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
      };
      function openLocalSession(sid,setIssue) {
        const registry=ctx.workspaces.list.getSnapshot();
        const rows=ctx.sessions.list.getSnapshot().byId;
        if(registry.archivedSessionIds?.includes(sid)||registry.items?.some(w=>w.archived&&w.sessionIds.includes(sid)))return setIssue(t('boundArchived'));
        if(!Object.hasOwn(rows,sid)||rows[sid]?.id!==sid)return setIssue(t('missing'));
        // Optional: an older host may lack the workspace navigator. Rooms then
        // explains the gap instead of failing to load the whole panel.
        const nav=ctx.uiWorkspace??ctx.get?.('uiWorkspace');
        if(typeof nav?.openSession!=='function')return setIssue(t('openUnavailable'));
        try { nav.openSession(sid); }
        catch(error) { setIssue(String(error?.message ?? error)); }
      }
      // One dialog for every way a member joins: an existing session on this or a
      // paired device, or a new session for a vacant role.
      function AddMember({ room, members, roster, onClose, onChanged }) {
        const dialog = React.useRef(null);
        const [sources, setSources] = React.useState(() => [{ hostId: "local", hostName: t("thisHost"), workspaces: readWorkspaceRows() }]);
        const [hostId, setHostId] = React.useState("local");
        const [workspaceId, setWorkspaceId] = React.useState("");
        const [shareHistory, setShareHistory] = React.useState(false);
        const [query, setQuery] = React.useState("");
        const [roleId, setRoleId] = React.useState("");
        const [roleWorkspaceId, setRoleWorkspaceId] = React.useState("");
        const [approved, setApproved] = React.useState(false);
        const [busy, setBusy] = React.useState(false);
        const [error, setError] = React.useState("");
        React.useEffect(() => {
          const node = dialog.current;
          node?.showModal?.();
          return () => { if (node?.open) node.close(); };
        }, []);
        React.useEffect(() => {
          const controller = new AbortController();
          void call("remoteSessions", {}, controller.signal).then((hosts) => {
            if (!controller.signal.aborted) setSources([{ hostId: "local", hostName: t("thisHost"), workspaces: readWorkspaceRows() }, ...(Array.isArray(hosts) ? hosts : [])]);
          }).catch(() => {});
          return () => controller.abort();
        }, []);
        const source = sources.find((item) => item.hostId === hostId) ?? sources[0];
        const workspace = source?.workspaces?.find((item) => item.id === workspaceId) ?? source?.workspaces?.[0];
        const isMember = (session) => members.some((member) => member.sessionId === String(session.id) && (
          hostId === "local" ? member.kind === "session" : member.kind === "remote" && member.hostId === hostId
        ));
        const text = query.trim().toLowerCase();
        const candidates = (workspace?.sessions ?? []).filter((session) => {
          const title = session.displayTitle ?? session.title ?? session.id;
          return (hostId === "local" || session.access === "send") && !isMember(session) && (!text || `${title} ${session.id}`.toLowerCase().includes(text));
        });
        const change = async (endpoint, args) => {
          if (busy) return;
          setBusy(true); setError("");
          try { await call(endpoint, { roomId: room.id, ...args }); await onChanged?.(); onClose(); }
          catch (cause) { setError(failure(cause)); }
          finally { setBusy(false); }
        };
        const add = (session) => {
          const alias = session.displayTitle ?? session.title ?? session.id;
          return hostId === "local"
            ? change("addMember", { member: { kind: "session", sessionId: String(session.id), alias, workspaceTitle: workspace?.title } })
            : change("addMember", { member: { kind: "remote", hostId, hostName: source?.hostName, sessionId: String(session.id), alias, workspaceTitle: workspace?.title,
                ...(shareHistory && newTeamDevice(room, hostId) && { shareHistory: true }) } });
        };
        const vacant = (roster?.roles ?? []).filter(r => !r.sessionId && !r.workspaceId);
        const projects = (ctx.workspaces.list.getSnapshot().items ?? []).filter(w => !w.archived);
        return h("dialog", { ref: dialog, className: "dshChatDialog", "aria-label": t("addMember"),
            onCancel: e => { e.preventDefault(); onClose(); }, onClick: e => { if (e.target === e.currentTarget) onClose(); } },
          h("header", { className: "dshChatDialogHead" }, h("h2", { className: "dshChatThreadTitle" }, t("addMember")),
            h("button", { type: "button", className: "dshChatIconButton", "aria-label": t("closeDialog"), onClick: onClose }, "×")),
          h("div", { className: "dshChatDialogBody", style: { display: "grid", gap: 18 } },
            error && h("p", { className: "dshChatError", role: "alert" }, error),
            h("section", null,
              h("h4", { className: "dshChatSectionTitle" }, t("addExisting")),
              h("label", { className: "dshChatFieldLabel" }, t("host"),
                h("select", { value: source?.hostId ?? "local", disabled: busy, onChange: (event) => { setHostId(event.target.value); setWorkspaceId(""); setShareHistory(false); }, className: "dshChatSelect" },
                  sources.map((item) => h("option", { key: item.hostId, value: item.hostId }, item.hostId === "local" ? item.hostName : `${item.hostName} · ${t("remote")}`)))),
              historyOption(room, hostId, shareHistory, setShareHistory, busy),
              h("label", { className: "dshChatFieldLabel" }, t("workspace"),
                h("select", { value: workspace?.id ?? "", onChange: (event) => setWorkspaceId(event.target.value), className: "dshChatSelect" },
                  (source?.workspaces ?? []).map((item) => h("option", { key: item.id, value: item.id }, item.title)))),
              h("input", { type: "search", value: query, onChange: (event) => setQuery(event.target.value), placeholder: t("searchSessions"), "aria-label": t("searchSessions"), className: "dshChatInput", style: { marginBottom: 8 } }),
              h("div", { className: "dshChatCandidateList" },
                candidates.slice(0, 50).map((session) => h("button", { key: session.id, type: "button", disabled: busy, onClick: () => add(session), className: "dshChatCandidate" },
                  h("span", { className: "dshChatCandidateName" }, session.displayTitle ?? session.title ?? session.id),
                  h("span", { className: "dshChatCandidateHint" }, "+"))),
                candidates.length === 0 && h("p", { className: "dshChatHint" }, workspace ? (text ? t("noMatching") : t("allMembers")) : t("noWorkspaces")))),
            vacant.length > 0 && h("section", null,
              h("h4", { className: "dshChatSectionTitle" }, t("addByRole")),
              h("form", { onSubmit: e => { e.preventDefault(); if (approved && roleWorkspaceId && roleId) return change("createTeamMember", { roleId, workspaceId: roleWorkspaceId, confirmInvite: true, expectedRevision: roster.revision }); } },
                h("label", { className: "dshChatFieldLabel" }, t("chooseRole"),
                  h("select", { value: roleId, disabled: busy, onChange: e => setRoleId(e.target.value), className: "dshChatSelect" }, h("option", { value: "" }, t("agendaNone")), vacant.map(r => h("option", { key: r.id, value: r.id }, r.name)))),
                h("label", { className: "dshChatFieldLabel" }, t("workspace"),
                  h("select", { value: roleWorkspaceId, disabled: busy, onChange: e => setRoleWorkspaceId(e.target.value), className: "dshChatSelect" }, h("option", { value: "" }, t("managerPick")), projects.map(w => h("option", { key: w.workspaceId, value: w.workspaceId }, w.title || w.path)))),
                h("label", { className: "dshChatToggle" }, h("input", { type: "checkbox", checked: approved, disabled: busy, onChange: e => setApproved(e.target.checked) }), t("roleSessionConfirm")),
                h("button", { type: "submit", className: "dshChatMentionChip", disabled: busy || !roleWorkspaceId || !roleId || !approved }, t("createRoleSession"))))));
      }
      function GearIcon({ size = 15 }) {
        return h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,'aria-hidden':true},
          h('circle',{cx:12,cy:12,r:3.2}),
          h('path',{d:'M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.09A1.7 1.7 0 0 0 10.1 3V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.09a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1.03z'}));
      }
      const statusLabelKey = status => ({working:'workingTask',blocked:'blockedTask',cancelled:'cancelledTask'})[status] ?? status;
      function OverviewPane({room,members,team,agent,devices}) {
        const [files,setFiles]=React.useState(null);
        const runtime=team?.runtime;
        React.useEffect(()=>{
          const ctrl=new AbortController();
          call('teamMemoryFiles',{roomId:room.id},ctrl.signal).then(value=>{if(!ctrl.signal.aborted)setFiles(Array.isArray(value)?value:[]);}).catch(()=>{if(!ctrl.signal.aborted)setFiles([]);});
          return ()=>ctrl.abort();
        },[room.id,runtime]);
        const hosts=new Map();
        for(const member of members){
          const remote=member.kind==='remote';
          const key=remote?`remote:${member.hostId}`:'local';
          let host=hosts.get(key);
          if(!host){
            const device=remote?devices.find(item=>item.hostId===member.hostId):undefined;
            host={key,name:remote?(member.hostName??device?.hostName??member.hostId.slice(0,8)):t('thisHost'),state:remote?(device?.state??'offline'):'online',count:0};
            hosts.set(key,host);
          }
          host.count++;
        }
        const tasks=team?.tasks??[];
        const counts={};
        for(const task of tasks) counts[task.status]=(counts[task.status]??0)+1;
        const active=counts.planned??0;
        const recent=[...tasks].filter(task=>!['accepted','cancelled'].includes(task.status)).sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,5);
        const idle=members.filter(member=>!['running','online','busy'].includes(runtimeState(member))).length;
        return h('aside',{className:'dshChatSide dshChatAgenda','aria-label':t('overview')},
          h('div',{className:'dshChatDialogBody'},
            h('div',{className:'dshChatPaneHead'},h('strong',null,t('overview'))),
            h('section',{className:'dshChatStatCard'},
              h('h4',{className:'dshChatStatTitle'},`${t('machines')} · ${hosts.size}`),
              [...hosts.values()].map(host=>h('div',{key:host.key,className:'dshChatStatRow'},
                h(StateDot,{state:host.state==='online'?'done':host.state==='connecting'?'warning':'idle'}),
                h('span',{className:'dshChatStatName'},host.name),
                h('span',{className:'dshChatStatMeta'},`${host.count} ${t(host.count===1?'roomMemberOne':'roomMemberCount')}`))),
              h('p',{className:'dshChatHint'},idle?`${idle} ${t('offline')}`:t('online'))),
            team&&h('section',{className:'dshChatStatCard'},
              h('h4',{className:'dshChatStatTitle'},`${t('recentWork')} · ${recent.length}`),
              Object.keys(counts).length>0&&h('div',{className:'dshChatStatChips'},['dispatched','working','blocked','submitted'].filter(status=>counts[status]).map(status=>h('span',{key:status,className:'dshChatStatChip'},`${t(statusLabelKey(status))} ${counts[status]}`))),
              recent.length===0?h('p',{className:'dshChatHint'},t('agendaEmpty')):recent.map(task=>{
                const role=team.roles?.find(item=>item.id===task.roleId);
                return h('div',{key:task.id,className:'dshChatStatRow'},
                  h('span',{className:'dshChatStatName',title:task.title},task.title),
                  h('span',{className:'dshChatStatMeta'},`${t(statusLabelKey(task.status))}${role?` · ${role.name}`:''}`));
              }),
              (team.routines??[]).length>0&&h('p',{className:'dshChatHint'},`${t('routines')} · ${team.routines.length}`),
              agent?.progress!=null&&h('p',{className:'dshChatHint'},`${t('managerTurns')}: ${agent.progress.turns}`)),
            h('section',{className:'dshChatStatCard'},
              h('h4',{className:'dshChatStatTitle'},t('documents')),
              files===null?h('p',{className:'dshChatHint'},t('working'))
                :files.length===0?h('p',{className:'dshChatHint'},t('noDocuments'))
                :files.slice(0,6).map(file=>h('div',{key:file.name,className:'dshChatStatRow'},
                  h('span',{className:'dshChatStatName',title:file.name},file.name),
                  h('span',{className:'dshChatStatMeta'},new Date(file.mtime).toLocaleDateString()))))));
      }
      function MemoryPane({team,setTeam,onTeamChanged}) {
        return h('aside',{className:'dshChatSide dshChatAgenda','aria-label':t('memory')},
          h('div',{className:'dshChatDialogBody'},
            h('div',{className:'dshChatPaneHead'},h('strong',null,t('memory'))),
            team===undefined?h('p',{role:'status'},t('working')):team&&h(TeamManagement,{team,setTeam,onTeamChanged})));
      }
      function SettingsNavIcon({ name, size = 16 }) {
        const paths = {
          profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 20c0-3.2 3.1-5.5 7-5.5s7 2.3 7 5.5',
          share: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z M8.5 11.5l2.5 2.5 4.5-5',
          pair: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
          network: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20',
          room: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19 12l1.6-1.2-1.6-2.8-1.9.6-1.6-1-.3-2h-3.2l-.3 2-1.6 1-1.9-.6L4.4 8.8 6 10l-1.6 2 1.6 1.2-1.6 2.8 1.9.6 1.6 1 .3 2h3.2l.3-2 1.6-1 1.9.6 1.6-2.8z'
        };
        return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
          h('path', { d: paths[name] ?? paths.profile }));
      }
      function PairedMachines({ devices = [], refresh, close }) {
        const [opened, setOpened] = React.useState('');
        const toggle = hostId => event => {
          if (event.currentTarget.open) setOpened(hostId);
          else if (opened === hostId) setOpened('');
        };
        return h('section', { className: 'dshChatSettingsGroup' },
          h('h3', { className: 'dshChatSettingsGroupTitle' }, `${t('pairedMachines')} · ${devices.length}`),
          devices.length === 0 ? h('p', { className: 'dshChatHint' }, t('notPaired'))
            : h('div', { className: 'dshChatSettingsCard' }, devices.map(item => h('details', {
                key: item.hostId, className: 'dshChatShareBlock', open: opened === item.hostId, onToggle: toggle(item.hostId)
              },
              h('summary', null, h('strong', null, item.hostName)),
              opened === item.hostId && h('div', { className: 'dshChatShareBody' }, h(DeviceSettings, { host: item, refresh, close }))))));
      }
      function RoomsSettings({section,onSection,dismiss,devices,refresh,rooms=[],room,onSelectRoom,members=[],weaveReady,onRoomsChanged,renderFactorySlot,onDirectoryPickerOpenChange}) {
        const [managerRuntime,setManagerRuntime]=React.useState(undefined);
        React.useEffect(()=>{
          setManagerRuntime(undefined);
          if(section!=='room'||!room||room.hostId) return;
          const ctrl=new AbortController();
          call('teamRoles',{roomId:room.id,includeManager:true},ctrl.signal).then(value=>{
            if(!ctrl.signal.aborted) setManagerRuntime(Array.isArray(value)?undefined:value?.manager?.runtime??null);
          }).catch(()=>{});
          return ()=>ctrl.abort();
        },[section,room?.id]);
        const sections=[['profile',t('profileTitle'),'profile'],['share',t('navShare'),'share'],['pair',t('pair'),'pair'],['network',t('navNetwork'),'network'],...(rooms.length>0?[['room',t('chatRoom'),'room']]:[])];
        const active=sections.some(item=>item[0]===section)?section:'profile';
        const label=(sections.find(item=>item[0]===active)||['',''])[1];
        const content=active==='profile'?h('div',{className:'dshChatSettingsStack'},
            h('section',{className:'dshChatSettingsGroup'},
              h('h3',{className:'dshChatSettingsGroupTitle'},t('profileDetails')),
              h(LocalProfile,{close:dismiss})),
            h(TeamSettingsCard,{renderFactorySlot,onDirectoryPickerOpenChange}))
          :active==='share'?h(SharePermissions,{devices,close:dismiss,refresh})
          :active==='pair'?h('div',{className:'dshChatSettingsStack'},
            h('section',{className:'dshChatSettingsGroup'},
              h('h3',{className:'dshChatSettingsGroupTitle'},t('thisHost')),
              h('div',{className:'dshChatSettingsCard'},h(DeviceSettings,{key:'pair',host:undefined,refresh,close:dismiss}))),
            h(PairedMachines,{devices,refresh,close:dismiss}))
          :active==='network'?h('div',{className:'dshChatSettingsCard'},h(NetworkSettings,{refresh}))
          :active==='room'?h('div',{className:'dshChatSettingsStack'},
            h('section',{className:'dshChatSettingsGroup'},
              h('h3',{className:'dshChatSettingsGroupTitle'},t('chatRoom')),
              h('div',{className:'dshChatSettingsCard',style:{padding:'16px'}},
                h('label',{className:'dshChatSettingsField'},
                  h('span',{className:'dshChatSettingsRowTitle'},t('chooseRoom')),
                  h('select',{className:'dshChatInput dshChatRoomSelect','aria-label':t('chooseRoom'),value:room?.id??'',onChange:event=>onSelectRoom?.(event.target.value)},
                    h('option',{value:''},t('chooseRoom')),
                    rooms.map(item=>h('option',{key:item.id,value:item.id},item.name??item.id)))))) ,
            room&&h(RoomConfig,{key:room.id,room,members,weaveReady,onChanged:onRoomsChanged,onClose:dismiss,managerRuntime}))
          :null;
        return h('div',{className:'dshChatSettings'},
          h('div',{className:'dshChatSettingsTitle'},t('settingsTitle')),
          h('div',{className:'dshChatSettingsHeader'},
            h('button',{type:'button',className:'dshChatSettingsClose','aria-label':t('closeDialog'),onClick:dismiss},
              h('svg',{width:14,height:14,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round','aria-hidden':true},
                h('path',{d:'M6 6l12 12M18 6 6 18'})))),
          h('nav',{className:'dshChatSettingsNav','aria-label':t('settingsTitle')},
            h('div',{className:'dshChatSettingsNavList'},sections.map(([value,name,icon])=>h('button',{key:value,type:'button',className:'dshChatSettingsNavItem','aria-current':active===value?'true':undefined,onClick:()=>onSection(value)},
              h('span',{className:'dshChatSettingsNavIcon','aria-hidden':true},h(SettingsNavIcon,{name:icon})),
              h('span',{className:'dshChatSettingsNavLabel'},name))))) ,
          h('section',{className:'dshChatSettingsBody'},
            h('div',{className:'dshChatSettingsContent'},
              h('h2',{className:'dshChatSettingsContentTitle'},label),
              content)));
      }
      function TeamManagement({team,setTeam,onTeamChanged}) {
        const [draft,setDraft]=React.useState(null);
        const [busy,setBusy]=React.useState(false), [error,setError]=React.useState(''), [notice,setNotice]=React.useState('');
        const lock=React.useRef(false), roomId=team.roomId, expectedRevision=team.revision;
        const values=draft??{name:team.name,summary:team.summary,decisions:team.decisions,roles:team.roles};
        const change=patch=>{setDraft({...values,...patch});setNotice('');};
        const perform=async(endpoint,options={})=>{
          if(lock.current) return;
          lock.current=true;setBusy(true);setError('');setNotice('');
          try {
            const result=await call(endpoint,{roomId,expectedRevision,...options});
            setTeam(result);setDraft(null);onTeamChanged?.();setNotice(t('managerSaved'));
          } catch(e){setError(e.message);}
          finally {lock.current=false;setBusy(false);}
        };
        const button=(key,onClick,disabled=false,extra={})=>h('button',{type:'button',onClick,disabled:busy||disabled,...extra},t(key));
        const field=(key,value,onChange,maxLength,rows)=>h('label',null,t(key),h(rows?'textarea':'input',{value,onChange:e=>onChange(e.target.value),maxLength,rows,required:!rows}));
        return h('section',{className:'manage'},
          h('div',{className:'actions'},draft&&button('projectUndo',()=>setDraft(null)),draft&&h('small',null,t('projectPending'))),
          error&&alert(error),(busy||notice)&&h('div',{role:'status'},busy?t('working'):notice),
          h('form',{onSubmit:e=>{e.preventDefault();return perform('saveTeamState',{changes:values});}},h('fieldset',{disabled:busy},
            field('projectName',values.name,name=>change({name}),80),
            field('projectSummary',values.summary,summary=>change({summary}),16000,3),
            field('projectDecisions',values.decisions,decisions=>change({decisions}),16000,2),
            values.roles.map((role,i)=>{
              const update=patch=>change({roles:values.roles.map((r,j)=>i===j?{...r,...patch}:r)});
              return h('fieldset',{key:role.id??i},field('projectRole',role.name,name=>update({name}),80),field('projectDuty',role.duties,duties=>update({duties}),2048,2));
            }),
            h('div',{className:'actions'},button('projectAdd',()=>change({roles:[...values.roles,{name:'',duties:''}]}),values.roles.length>=64),
              button('projectSave',undefined,!draft,{type:'submit',className:'primary'})))));
      }
      function TeamCalendar({room,onClose,onRoomsChanged,panel='agenda'}) {
        const lock = React.useRef(false);
        const [team,setTeam] = React.useState(undefined), [busy,setBusy] = React.useState(false), [error,setError] = React.useState('');
        const [day,setDay] = React.useState(''), [anchor,setAnchor] = React.useState(Date.now()), [view,setView] = React.useState('week');
        const [filter,setFilter] = React.useState('');
        const [edit,setEdit] = React.useState(null), [review,setReview] = React.useState(null);
        const [worklogs,setWorklogs] = React.useState([]);
        const roomId = room.id;
        const run = async (endpoint='teamState',args={}) => {
          if (lock.current) return;
          lock.current=true; setBusy(true); setError('');
          try {
            const result = await call(endpoint,{roomId,...args});
            if(args.action?.type==='add')setFilter('');
            if (args.action?.fields && day) {
              const due = args.action.fields.dueAt;
              if (due == null) setDay('');
              else { setDay(dateKey(due)); setAnchor(due); }
            }
            setTeam(result); setEdit(null); setReview(null);
          } catch (e) { setError(e.message); }
          finally { lock.current=false; setBusy(false); }
        };
        React.useEffect(()=>{void run();},[roomId]);
        React.useEffect(()=>{
          const ctrl=new AbortController();
          call('teamWorklogs',{roomId},ctrl.signal).then(rows=>{if(!ctrl.signal.aborted)setWorklogs(Array.isArray(rows)?rows:[]);}).catch(()=>{});
          return ()=>ctrl.abort();
        },[roomId]);
        const button = (label,onClick,props={}) => h('button',{type:'button',disabled:busy,onClick,...props},t(label));
        const task = action=>run('updateTeamTask',{expectedRevision:team.revision,action});
        const monday = new Date(anchor); monday.setHours(12,0,0,0); monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
        const offset = n=>{const d=new Date(monday);d.setDate(d.getDate()+n);return d;};
        const dateKey = d=>localStamp(d).slice(0,10);
        const today=dateKey(Date.now());
        const tasks=team?.tasks ?? [];
        const dated=tasks.filter(i=>i.dueAt!==null);
        const statusKey=item=>item.status==='dispatched'&&!item.dispatch?.acknowledged?'unconfirmed':item.status;
        const shown=(day ? dated.filter(i=>dateKey(i.dueAt)===day) : tasks.filter(i=>!filter||statusKey(i)===filter)).sort((a,b)=>(a.dueAt??Infinity)-(b.dueAt??Infinity));
        const moveWeek=n=>{ setAnchor(offset(n).getTime());setDay(dateKey(offset(n))); };
        const monthStart=(()=>{const d=new Date(anchor);d.setHours(12,0,0,0);d.setDate(1);return d;})();
        const monthGrid=(()=>{const start=new Date(monthStart);start.setDate(1-((start.getDay()+6)%7));return Array.from({length:42},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d;});})();
        const monthLabel=new Intl.DateTimeFormat(undefined,{year:'numeric',month:'long'}).format(monthStart);
        const move=n=>{ if(view==='week'){ moveWeek(n*7); return; } const d=new Date(anchor);d.setHours(12,0,0,0);d.setDate(1);d.setMonth(d.getMonth()+n);setAnchor(d.getTime());setDay(''); };
        const submit=e=>{
          e.preventDefault();
          const data=new FormData(e.currentTarget), stamp=data.get('dueAt');
          const dueAt=stamp?new Date(stamp).getTime():null;
          if(stamp && (!Number.isFinite(dueAt)||localStamp(dueAt)!==stamp)) return setError(t('agendaInvalid'));
          const fields={title:data.get('title'),details:data.get('details'),dueAt,roleId:data.get('roleId')||null,requires:data.getAll('requires')};
          return task(edit.id?{type:'edit',id:edit.id,fields}:{type:'add',fields});
        };
        const form=edit && h('form',{onSubmit:submit},
          h('label',null,t('agendaTitle'),h('input',{name:'title',required:true,maxLength:160,defaultValue:edit.title})),
          h('label',null,t('agendaDue'),h('input',{type:'datetime-local',name:'dueAt',min:'1970-01-02T00:00',max:'9999-12-30T23:59',defaultValue:edit.id?(edit.dueAt==null?'':localStamp(edit.dueAt)):day?`${day}T17:00`:''})),
          h('label',null,t('agendaDetails'),h('textarea',{name:'details',rows:3,maxLength:4096,defaultValue:edit.details})),
          h('label',null,t('agendaRole'),h('select',{name:'roleId',defaultValue:edit.roleId??''},h('option',{value:''},t('agendaNone')),team.roles.map(r=>h('option',{key:r.id,value:r.id},r.name)))),
          tasks.some(i=>i.id!==edit.id&&i.status!=='cancelled') && h('label',null,t('agendaNeeds'),h('select',{multiple:true,name:'requires',defaultValue:edit.requires??[]},tasks.filter(i=>i.id!==edit.id&&i.status!=='cancelled').map(i=>h('option',{key:i.id,value:i.id},i.title)))),
          h('div',{className:'actions'},button('agendaSave',undefined,{type:'submit',className:'primary'}),button('cancel',()=>setEdit(null))));
        const transitions={planned:['working','blocked','cancelled'],dispatched:['working','blocked','cancelled'],working:['blocked','submitted','cancelled'],blocked:['planned','working','cancelled'],submitted:['working','accepted']};
        const renderTask=item=>{
          const assigned=team.bindings?.find(b=>b.roleId===item.roleId);
          // A role whose session is gone is dispatched to as a logical member; it is re-hosted on send.
          const role=team.roles.find(r=>r.id===item.roleId);
          const lost=assigned&&!assigned.sessionId&&role;
          const recipients=lost?[{ref:`team:role:${assigned.roleId}`,label:role.name}]
            :(room.members??[]).filter(m=>!assigned||(m.kind==='session'&&m.sessionId===assigned.sessionId))
              .map(m=>({ref:memberReference(m),label:`${m.alias||m.sessionId} · ${m.hostId?.slice(0,8)||t('thisHost')} / ${m.sessionId.slice(-8)}`}));
          const status=item.status==='dispatched'?t(item.dispatch?.acknowledged?'assignAck':'assignUnknown'):t(({working:'workingTask',blocked:'blockedTask',cancelled:'cancelledTask'})[item.status]??item.status);
          const overdue=item.dueAt!=null && item.dueAt<Date.now() && transitions[item.status];
          const info=[status,team.roles.find(r=>r.id===item.roleId)?.name,item.dueAt!=null&&new Date(item.dueAt).toLocaleString(),overdue&&t('agendaOverdue')].filter(Boolean).join(' · ');
          const move=(status,note='')=>task({type:'transition',id:item.id,status,note});
          return h('details',{key:item.id},h('summary',null,h('bdi',null,item.title),h('small',null,info)),
            item.details&&h('p',null,item.details),item.note&&h('p',null,item.note),
            item.dispatch&&h('p',null,`${t('assignTo')}: ${item.dispatch.recipient}`),
            item.status==='planned'&&!item.dispatch&&recipients.length>0&&h('details',null,h('summary',null,t('assignTo')),
              h('form',{onSubmit:e=>{
                e.preventDefault();const data=new FormData(e.currentTarget);
                if(data.get('approval')==='yes'&&data.get('recipient'))return run('dispatchTeamTask',{expectedRevision:team.revision,taskId:item.id,recipient:data.get('recipient'),confirmExecution:true});
              }},h('label',null,t('assignTo'),h('select',{name:'recipient',required:true,defaultValue:''},h('option',{value:''},t('agendaNone')),
                recipients.map(m=>h('option',{key:m.ref,value:m.ref},m.label)))),
                h('label',{className:'approval'},h('input',{type:'checkbox',required:true,name:'approval',value:'yes'}),t('assignConfirm')),
                button('assignSend',undefined,{type:'submit'}))),
            item.requires.length>0&&h('p',null,`${t('agendaNeeds')}: ${item.requires.map(id=>tasks.find(i=>i.id===id)?.title).join(', ')}`),
            review?.id===item.id?h('form',{onSubmit:e=>{e.preventDefault();return move(review.status,new FormData(e.currentTarget).get('note'));}},
              h('label',null,t('agendaNote'),h('textarea',{name:'note',required:true,maxLength:2048})),
              h('div',{className:'actions'},button(review.label,undefined,{type:'submit',className:'primary'}),button('cancel',()=>setReview(null)))):
            h('div',{className:'actions'},!item.dispatch&&['planned','blocked'].includes(item.status)&&button('agendaEdit',()=>setEdit(item)),
              (transitions[item.status]??[]).filter(s=>!item.dispatch||s!=='planned').map(status=>{
                const label=item.status==='submitted'&&status==='working'?'agendaReturn':`move${status[0].toUpperCase()+status.slice(1)}`;
                return button(label,()=>['submitted','blocked'].includes(status)?setReview({id:item.id,status,label}):move(status),{key:status});
              })));
        };
        return h('aside',{className:'dshChatSide dshChatAgenda','aria-label':t(panel)},
          h('header',{className:'dshChatDialogHead'},h('strong',null,t(panel)),h('button',{type:'button','aria-label':t('closePane'),onClick:onClose},'×')),
          h('div',{className:'dshChatDialogBody','aria-busy':busy},
            error&&h('div',{role:'alert'},alert(error),button('agendaRefresh',()=>run())),
            busy&&h('span',{role:'status'},t('working')),
            team===null&&h('p',null,t('agendaIntro')),
            team===null&&button('agendaEnable',()=>run('saveTeamState',{expectedRevision:0,changes:{}}),{className:'primary'}),
            team&&!edit&&h('nav',null,
              button('agendaViewWeek',()=>setView('week'),{'aria-pressed':view==='week'}),
              button('agendaViewMonth',()=>setView('month'),{'aria-pressed':view==='month'}),
              button('agendaToday',()=>{setAnchor(Date.now());setDay(today);}),
              button('agendaRefresh',()=>run()),
              button('agendaAdd',()=>setEdit({}),{className:'primary',style:{marginInlineStart:'auto'}})),
            team&&!edit&&h('nav',{style:{justifyContent:'space-between'}},button('agendaPrev',()=>move(-1)),h('strong',null,view==='month'?monthLabel:new Intl.DateTimeFormat(undefined,{year:'numeric',month:'short',day:'numeric'}).formatRange(monday,offset(6))),button('agendaNext',()=>move(1))),
            team&&!edit&&h('div',{className:'dshChatAgendaFilter'},
              h('select',{value:filter,'aria-label':t('agendaFilter'),onChange:e=>setFilter(e.target.value)},
                h('option',{value:''},`${t('agendaAll')} · ${tasks.length}`),
                ['planned','dispatched','unconfirmed','working','blocked','submitted','accepted','cancelled'].map(value=>{
                  const key=({working:'workingTask',blocked:'blockedTask',cancelled:'cancelledTask',unconfirmed:'agendaUnconfirmed'})[value]??value;
                  return h('option',{key:value,value},`${t(key)} · ${tasks.filter(i=>statusKey(i)===value).length}`);
                })),
              day&&button('agendaClearDay',()=>setDay(''))),
            view==='week'&&team&&!edit&&h('div',{className:'week'},Array.from({length:7},(_,i)=>{
              const date=offset(i),key=dateKey(date),count=dated.filter(x=>dateKey(x.dueAt)===key).length;
              return h('button',{key,type:'button','aria-pressed':key===day,'aria-current':today===key?'date':undefined,'aria-label':`${date.toLocaleDateString()} · ${count}`,onClick:()=>setDay(key===day?'':key)},date.toLocaleDateString(undefined,{weekday:'short'}),h('b',null,date.getDate()),h('small',null,count||''));
            })),
            view==='month'&&team&&!edit&&h('div',{className:'month'},monthGrid.map(date=>{
              const key=dateKey(date),count=dated.filter(x=>dateKey(x.dueAt)===key).length;
              return h('button',{key,type:'button','aria-pressed':key===day,'data-out':date.getMonth()!==monthStart.getMonth()||undefined,'aria-label':`${date.toLocaleDateString()} · ${count}`,onClick:()=>{setAnchor(date.getTime());setDay(key===day?'':key);}},h('b',null,date.getDate()),h('small',null,count||''));
            })),
            form,
            team&&!edit&&h('section',null,shown.length?shown.map(renderTask):h('p',null,t('agendaEmpty'))),
            team&&!edit&&worklogs.length>0&&h('details',{className:'dshChatRoutines','data-readonly':'true',style:{marginTop:8}},
              h('summary',null,`${t('worklogs')} · ${worklogs.length}`),
              worklogs.map(entry=>h('div',{key:entry.file||entry.date,style:{padding:'4px 0'}},
                h('strong',null,`${entry.date} · ${entry.title}`),h('p',{className:'dshChatHint'},entry.summary)))),
team&&!edit&&h('details',{className:'dshChatRoutines',style:{marginTop:8}},
              h('summary',null,`${t('routines')} · ${(team.routines??[]).length}`),
              (team.routines??[]).map(entry=>{
                const days=entry.weekdays.length===7?t('routineDaily'):entry.weekdays.length===5&&entry.weekdays.every(d=>d>=1&&d<=5)?t('routineWeekdays'):entry.weekdays.join(',');
                return h('div',{key:entry.id,style:{display:'flex',gap:8,alignItems:'center',justifyContent:'space-between',padding:'4px 0'}},
                  h('span',null,`${entry.title} · ${entry.time} · ${days}${entry.confirmed?'':` · ${t('routinePending')}`}`),
                  h('span',{style:{display:'flex',gap:6}},!entry.confirmed&&button('routineConfirm',()=>run('confirmRoutine',{expectedRevision:team.revision,routineId:entry.id})),button('routineDelete',()=>run('deleteRoutine',{expectedRevision:team.revision,routineId:entry.id}))));
              }),
              h('form',{onSubmit:e=>{e.preventDefault();const data=new FormData(e.currentTarget);const weekdays=data.get('days')==='weekdays'?[1,2,3,4,5]:[1,2,3,4,5,6,7];return run('addRoutine',{expectedRevision:team.revision,title:data.get('title'),details:data.get('details')||'',time:data.get('time'),weekdays,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone});}},
                h('label',null,t('routineTitle'),h('input',{name:'title',required:true,maxLength:160})),
                h('label',null,t('routineTime'),h('input',{name:'time',type:'time',required:true,defaultValue:'09:00'})),
                h('label',null,t('routineDays'),h('select',{name:'days'},h('option',{value:'daily'},t('routineDaily')),h('option',{value:'weekdays'},t('routineWeekdays')))),
                h('label',null,t('routineDetails'),h('textarea',{name:'details',rows:2,maxLength:4096})),
                button('routineAdd',undefined,{type:'submit',className:'primary'})))));
      }

      function usePortraits(roomId,revision,revoked=false) {
        const [data,setData]=React.useState({avatars:{}});
        const version=React.useRef(0);
        React.useEffect(()=>{
          if(revoked)return;
          const ctrl=new AbortController(),start=version.current;
          call('roomPortraits',{roomId},ctrl.signal).then(result=>{
            if(!ctrl.signal.aborted&&version.current===start&&result?.avatars)setData(result);
          }).catch(()=>{});
          return ()=>ctrl.abort();
        },[roomId,revision,revoked]);
        return [data,result=>{version.current++;setData(result);}];
      }
      function MemberPane({room,devices,open,onClose,catalog,portraits={avatars:{}},onPortrait,onRoomsChanged,roster,rosterError,onRetryRoster,reloadRoster,onAdd,team,agent,teamBusy,teamAction}) {
        const [edit,setEdit]=React.useState(null),[saving,setSaving]=React.useState(false);
        const [rehosting,setRehosting]=React.useState(false);
        const manager=roster?roster.manager:portraits.manager;
        const trigger=React.useRef(null);
        const cancelEdit=()=>{setEdit(null);trigger.current?.focus();};
        const collapsed=target=>e=>{if(!e.currentTarget.open&&!saving&&edit?.target===target)setEdit(null);};
        const editor=(target,type,value,label)=>{
          if(room.sync?.revoked)return null;
          if(edit?.target!==target)return h('button',{type:'button',disabled:saving||!!edit||!catalog?.[type]?.length,onClick:e=>{
            trigger.current=e?.currentTarget?.closest('details')?.querySelector('summary');setEdit({target,value});
          }},t('avatarEdit'));
          const save=async()=>{
            setSaving(true);setIssue('');
            try{onPortrait(await call('setRoomPortrait',{roomId:room.id,target,avatar:edit.value}));setEdit(null);}
            catch(e){setIssue(failure(e));}finally{setSaving(false);}
          };
          return h('div',{className:'dshChatPortraitEditor',onKeyDown:e=>{
            if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!saving)cancelEdit();}
          }},portraitPicker(catalog,type,label,edit.value,value=>setEdit({target,value}),saving),
            h('div',{className:'dshChatPortraitActions'},h('button',{type:'button',disabled:saving,onClick:cancelEdit},t('cancel')),
              h('button',{type:'button',className:'primary',disabled:saving,onClick:save},t('profileSave'))),h('small',null,t('avatarLocal')));
        };
        const [issue,setIssue]=React.useState('');
        const roles=roster?.roles??[];
        const owned=!room.hostId&&!room.sync?.revoked;
        // A role whose session is gone stays a member: it is rebuilt on demand.
        const lost=owned?roles.filter(r=>r.workspaceId&&!r.sessionId):[];
        const vacant=owned?roles.filter(r=>!r.sessionId&&!r.workspaceId):[];
        const rehost=async role=>{
          if(rehosting) return;
          setRehosting(true);setIssue('');
          try{await call('rehostTeamMember',{roomId:room.id,roleId:role.id,expectedRevision:roster.revision});await onRoomsChanged?.();reloadRoster?.();}
          catch(e){setIssue(failure(e));}
          finally{setRehosting(false);}
        };
        const resolve=m=>{
          const sid=m.sessionId;
          const device=m.kind==='remote'?m.hostId:room.hostId;
          const local=m.kind==='session'&&!room.hostId || !!room.self&&device===room.self;
          if(local){
            const registry=ctx.workspaces.list.getSnapshot();
            const workspace=registry.items?.find(w=>w.sessionIds.includes(sid));
            const rows=ctx.sessions.list.getSnapshot().byId;
            const session=Object.hasOwn(rows,sid)&&rows[sid]?.id===sid?rows[sid]:undefined;
            const archived=registry.archivedSessionIds?.includes(sid)||workspace?.archived;
            return {local:true,workspace,session,host:t('thisHost'),reason:archived?'boundArchived':!session?'missing':null};
          }
          const host=device&&devices.find(d=>d.hostId===device);
          const workspace=host?.workspaces.find(w=>w.sessions.some(s=>s.id===sid));
          const session=workspace?.sessions.find(s=>s.id===sid);
          return {local:false,host:host?.hostName||device||t('remote'),workspace,session,device,
            reason:!host||host.state==='offline'?'hostOffline':!['send','read'].includes(session?.access)?'boundRestricted':null};
        };
        const go=m=>{
          const info=resolve(m);
          if(info.reason||room.sync?.revoked) return setIssue(t(info.reason||'teamRevoked'));
          if(info.local) openLocalSession(m.sessionId,setIssue);
          else open({hostId:info.device,workspaceId:info.workspace.id,sessionId:m.sessionId});
        };
        const field=(label,value)=>h('div',{key:label,style:{display:'contents'}},h('dt',null,label),h('dd',null,value));
        const binding=(m,info,role)=>{
          const state=info.session?.state??runtimeState(m);
          const title=info.session?.displayTitle||info.session?.title||m.alias||m.sessionId;
          return h('div',null,
            h('dl',null,role&&field(t('agendaRole'),role.name),field(t('boundSession'),title),field('ID',m.sessionId),
              field(t('workspace'),info.workspace?.title||m.workspaceTitle||t('agendaNone')),
              !info.reason&&state!=='unknown'&&field(t('bindingStatus'),t(['idle','running','offline','online'].includes(state)?state:'unknown')),
              field(t('host'),info.local?info.host:info.device||info.host)),
            h('div',{className:'dshChatPortraitActions'},info.reason||room.sync?.revoked?h('p',null,t(info.reason||'teamRevoked')):
              h('button',{type:'button',onClick:()=>go(m)},t('openBound'),info.session?.access==='read'?` · ${t('read')}`:'')));
        };
        const managed=owned&&manager?.runtime?{kind:'session',sessionId:manager.runtime,alias:manager.name}:null;
        const managerRuntime=manager?.runtime??(room.distributed?room.members.find(m=>m.kind==='session'&&m.alias==='TeamAgent')?.sessionId:undefined);
        const members=room.members.filter(m=>!managed||m.kind!=='session'||m.sessionId!==managed.sessionId);
        const count=members.length+Number(Boolean(owned&&manager));
        return h('aside',{className:'dshChatSide dshChatAgenda','aria-label':t('members')},
          h('div',{className:'dshChatDialogBody'},
            h('div',{className:'dshChatPaneHead'},h('strong',null,`${t('members')} · ${count}`),
              owned&&h('button',{type:'button',className:'dshChatIconButton','aria-label':t('addMember'),title:t('addMember'),'aria-haspopup':'dialog',onClick:onAdd},h(PlusIcon))),
            alert(issue),
            owned&&rosterError&&h('div',null,alert(rosterError),h('button',{type:'button',onClick:onRetryRoster},t('agendaRefresh'))),
            owned&&!roster&&!manager&&!rosterError&&h('span',{role:'status'},t('working')),
            owned&&manager&&h('details',{onToggle:collapsed('manager')},h('summary',{className:'dshChatPortraitLine'},avatar(catalog,'human',portraits.avatars.manager??2,'TeamAgent'),h('span',null,'TeamAgent',h('small',null,manager.name))),
              managed?binding(managed,resolve(managed)):h('p',null,t('managerAwait')),
              team&&h('div',null,
                agent?.progress!=null&&h('p',{className:'dshChatHint'},`${t('managerTurns')}: ${agent.progress.turns}`),
                h('div',{className:'actions',title:t('managerHelp')},
                  !team.runtime&&h('button',{type:'button',disabled:teamBusy,onClick:()=>teamAction('createTeamRuntime'),title:t('managerLostHint')},t('managerNew')),
                  team.runtime&&h('button',{type:'button',disabled:teamBusy,onClick:()=>teamAction('injectTeamSnapshot')},t('managerInject')),
                  team.runtime&&!team.coordination&&h('button',{type:'button',disabled:teamBusy,onClick:()=>teamAction('saveTeamState',{changes:{runtime:null}})},t('managerStop'))),
                team.runtime&&h('details',null,h('summary',null,t('managerReview')),
                  team.coordination
                    ? h('div',null,h('p',null,agent?.coord?.status==='active'?`${t('managerActive')} · ${t('managerMinutes')}: ${team.coordination.minutes}`:t('managerCheck')),
                        h('button',{type:'button',disabled:teamBusy,onClick:()=>teamAction('setTeamCoordination',{minutes:null})},t('managerPause')))
                    : h('form',{onSubmit:e=>{e.preventDefault();const data=new FormData(e.currentTarget);if(data.get('approval')==='yes')return teamAction('setTeamCoordination',{minutes:Number(data.get('minutes')),confirmExecution:true});}},
                        h('label',null,t('managerMinutes'),h('input',{type:'number',name:'minutes',min:15,max:10080,required:true,defaultValue:60})),
                        h('label',{className:'approval'},h('input',{type:'checkbox',name:'approval',value:'yes',required:true}),t('managerApprove')),
                        h('button',{type:'submit',disabled:teamBusy},t('managerStart'))))),
              editor('manager','human',portraits.avatars.manager??2,'TeamAgent')),
            !count&&(!owned||roster)&&h('p',null,t('noMembers')),
            vacant.length>0&&h('p',null,`${t('roleAwaiting')}: ${vacant.map(r=>r.name).join(', ')}`),
            lost.map(r=>{
              const ref=`team:role:${r.id}`,portrait=portraits.avatars[ref]??agentIndex(room.owner??room.self,r.id);
              return h('details',{key:ref},h('summary',{className:'dshChatPortraitLine',title:t('memberLostHint')},avatar(catalog,'agent',portrait,r.name),h('span',null,h('bdi',null,r.name),h('small',null,`${t('thisHost')} · ${t('memberLost')}`))),
                h('div',{className:'dshChatPortraitActions'},h('button',{type:'button',disabled:rehosting,onClick:()=>rehost(r),title:t('memberLostHint')},t('memberRehost'))),
                editor(ref,'agent',portrait,r.name));
            }),
            members.map(m=>{
              const info=resolve(m),title=info.session?.displayTitle||info.session?.title||m.alias||m.sessionId;
              const role=owned&&info.local&&roles.find(r=>r.sessionId===m.sessionId);
              const ref=memberReference(m),origin=m.kind==='remote'?m.hostId:room.owner??room.hostId??room.self;
              const isTeam=m.kind==='session'&&m.sessionId===managerRuntime;
              const portrait=isTeam?portraits.avatars.manager??2:portraits.avatars[ref]??agentIndex(origin,m.sessionId);
              return h('details',{key:ref,onToggle:collapsed(ref)},h('summary',{className:'dshChatPortraitLine'},avatar(catalog,isTeam?'human':'agent',portrait,m.alias||title),h('span',null,h('bdi',null,m.alias||title),h('small',null,info.host))),
                binding(m,info,role),
                !isTeam&&editor(ref,'agent',portrait,m.alias||title));
            })));
      }
      function RoomChat({ room, onRoomsChanged, weaveReady, devices=[], open, onOpenSettings }) {
        const catalog = useCatalog();
        const [messages, setMessages] = React.useState([]);
        const members = room.members ?? [];
        const revoked = room.sync?.revoked === true;
        const [syncing, setSyncing] = React.useState(false);
        const [syncError, setSyncError] = React.useState("");
        const sync = async () => {
          if (syncing || revoked || !room.distributed) return;
          setSyncing(true); setSyncError("");
          try { await call("syncTeam", { roomId: room.id }); await onRoomsChanged?.(); }
          catch (cause) { setSyncError(String(cause?.message ?? cause)); }
          finally { setSyncing(false); }
        };
        const [draft, setDraft] = React.useState("");
        const [selected, setSelected] = React.useState([]);
        const [sending, setSending] = React.useState(false);
        const [error, setError] = React.useState("");
        const [panel,setPanel] = React.useState('members');
        const [portraits,onPortrait]=usePortraits(room.id,panel==='members',revoked);
        const owner=!room.hostId&&!revoked;
        // The room's logical members: roles and the TeamAgent, each with or without a session.
        const [roster,setRoster]=React.useState(undefined),[rosterError,setRosterError]=React.useState(''),[rosterEpoch,setRosterEpoch]=React.useState(0),[adding,setAdding]=React.useState(false);
        const reloadRoster=()=>setRosterEpoch(n=>n+1);
        React.useEffect(()=>{
          if(!owner){setRoster(undefined);return;}
          const ctrl=new AbortController();setRosterError('');
          call('teamRoles',{roomId:room.id,includeManager:true},ctrl.signal).then(result=>{
            if(ctrl.signal.aborted)return;
            setRoster(Array.isArray(result)?previous=>({roles:result,manager:previous?.manager??null,revision:0}):result);
          }).catch(cause=>{if(!ctrl.signal.aborted)setRosterError(failure(cause));});
          return ()=>ctrl.abort();
        },[room.id,owner,rosterEpoch]);
        const manager=roster?.manager??portraits.manager;
        const managerRuntime=manager?.runtime??(room.distributed?members.find(m=>m.kind==='session'&&m.alias==='TeamAgent')?.sessionId:undefined);
        const logical=owner?[
          ...(manager&&!manager.runtime?[{ref:'team:manager',name:'TeamAgent'}]:[]),
          ...((roster?.roles??[]).filter(r=>r.workspaceId&&!r.sessionId).map(r=>({ref:`team:role:${r.id}`,name:r.name})))
        ]:[];
        // The team record, its progress and coordination power the TeamAgent row and the memory tab.
        const [team,setTeam]=React.useState(undefined);
        const [agent,setAgent]=React.useState(null);
        const [teamBusy,setTeamBusy]=React.useState(false);
        const loadAgent=async(signal)=>{
          const [p,c]=await Promise.all([call('teamProgress',{roomId:room.id},signal),call('teamCoordination',{roomId:room.id},signal)]);
          setAgent({progress:p,coord:c});
        };
        React.useEffect(()=>{
          if(!owner) return;
          const ctrl=new AbortController();
          call('teamState',{roomId:room.id},ctrl.signal).then(t=>{if(!ctrl.signal.aborted)setTeam(t);}).catch(e=>{if(!ctrl.signal.aborted)setError(failure(e));});
          loadAgent(ctrl.signal).catch(e=>{if(!ctrl.signal.aborted)setError(failure(e));});
          return ()=>ctrl.abort();
        },[room.id,owner,roster?.revision]);
        const teamAction=async(endpoint,options={})=>{
          if(teamBusy||!team) return;
          setTeamBusy(true);setError('');
          try{
            const result=await call(endpoint,{roomId:room.id,expectedRevision:team.revision,...options});
            if(endpoint!=='injectTeamSnapshot'){setTeam(result);await onRoomsChanged?.();reloadRoster?.();}
            await loadAgent();
          }catch(e){setError(failure(e));}
          finally{setTeamBusy(false);}
        };
        React.useEffect(()=>{setPanel('members');},[room.id]);
        const closePanel=()=>setPanel('members');
        // One sidebar, DSH's own SegmentedTabs; the old icon rail is gone.
        const tabs=[
          owner&&{id:'dsh-chat-tab-overview',value:'overview',label:t('overview'),panelId:'dsh-chat-panel-overview'},
          {id:'dsh-chat-tab-members',value:'members',label:t('members'),panelId:'dsh-chat-panel-members'},
          owner&&{id:'dsh-chat-tab-agenda',value:'agenda',label:t('agenda'),panelId:'dsh-chat-panel-agenda'},
          owner&&{id:'dsh-chat-tab-memory',value:'memory',label:t('memory'),panelId:'dsh-chat-panel-memory'}
        ].filter(Boolean);
        React.useEffect(()=>{ if(!tabs.some(tab=>tab.value===panel)) setPanel('members'); });
        const scroll = React.useRef(null);
        const human = `${ROOM_HUMAN_PREFIX}${room.id}`;
        React.useEffect(() => {
          const controller = new AbortController(); let timer;
          const poll = async () => {
            try {
              const next = await call("messages", { roomId: room.id, limit: 200, waitMs: 0 }, controller.signal);
              if (!controller.signal.aborted) { setMessages(Array.isArray(next) ? next : []); setError(""); }
            } catch (cause) {
              if (!controller.signal.aborted) setError(String(cause?.message ?? cause));
            } finally {
              if (!controller.signal.aborted) timer = setTimeout(poll, 1500);
            }
          };
          void poll();
          return () => { controller.abort(); clearTimeout(timer); };
        }, [room.id]);
        React.useEffect(() => { const node = scroll.current; if (node) node.scrollTop = node.scrollHeight; }, [messages.length]);
        const nameOf = (member) => {
          const row = room.hostId || member.kind === "remote" ? undefined : ctx.sessions.list.getSnapshot().byId[member.sessionId];
          return row?.displayTitle ?? row?.title ?? member.alias ?? member.sessionId;
        };
        const unavailable = value => ["offline", "host-offline", "archived", "missing"].includes(runtimeState(value));
        const online = new Set(members.filter(member => !unavailable(member)).map(memberReference));
        const stale = selected.some(ref => !ref.startsWith("team:") && !online.has(ref));
        const toggle = ref => setSelected(items => items.includes(ref) ? items.filter(id => id !== ref) : [...items, ref]);
        const [memberMenu,setMemberMenu]=React.useState(false);
        const isTeamMember=m=>m.kind==='session'&&managerRuntime===m.sessionId;
        const chipRef=m=>memberReference(m);
        const chipName=m=>isTeamMember(m)?'TeamAgent':nameOf(m);
        const chipPortrait=m=>isTeamMember(m)?portraits.avatars.manager??2:portraits.avatars[chipRef(m)]??agentIndex(m.kind==='remote'?m.hostId:room.owner??room.hostId??room.self,m.sessionId);
        const chipAvatar=m=>avatar(catalog,isTeamMember(m)?'human':'agent',chipPortrait(m),chipName(m));
        const chipMembers=[...members].sort((a,b)=>Number(isTeamMember(b))-Number(isTeamMember(a)));
        const visibleMembers=chipMembers.slice(0,3), hiddenMembers=chipMembers.slice(3);
        const openMember=m=>{
          if(m.kind==='remote'){
            const host=devices.find(d=>d.hostId===m.hostId);
            const workspace=host?.workspaces.find(w=>w.sessions.some(s=>s.id===m.sessionId));
            if(!host||host.state==='offline'||!workspace){setError(t('hostOffline'));return;}
            open({hostId:m.hostId,workspaceId:workspace.id,sessionId:m.sessionId});
            return;
          }
          openLocalSession(m.sessionId,setError);
        };
        const memberChip=m=>h('button',{key:chipRef(m),type:'button',className:'dshChatMemberChip',title:`${nameOf(m)} · ${m.sessionId}`,onClick:()=>openMember(m)},chipAvatar(m),h('span',null,chipName(m)));
        const send = async (event) => {
          event.preventDefault();
          if (revoked || !draft.trim() || sending || stale) return;
          setSending(true); setError("");
          try {
            await call("send", { request: { roomId: room.id, author: human, authorAlias: t("you"), text: draft.trim(), mentions: selected } });
            setDraft(""); setSelected([]); reloadRoster();
          } catch (cause) { setError(String(cause?.message ?? cause)); }
          finally { setSending(false); }
        };
        const renderMessage = message => {
          const person = message.author === human || message.author === 'human' || String(message.author).startsWith('dsh-chat-human:');
          const origin = message.deviceId ?? message.authorHostId ?? (person ? undefined : room.owner ?? room.hostId ?? room.self);
          const mine = Boolean(origin && origin === room.self);
          const alias = person ? message.human?.name || (mine ? t('you') : t('person'))
            : message.authorAlias || nameOf({ kind:message.authorHostId?'remote':'session',sessionId:message.author });
          const device = message.human?.deviceName || (mine ? t('thisHost') : origin?.slice(0,8)) || t('unknownOrigin');
          const date = new Date(message.sentAt);
            const manager=isTeamMember({kind:'session',sessionId:message.author});
          const ref=memberReference(origin&&origin!==(room.owner??room.hostId??room.self)?{kind:'remote',hostId:origin,sessionId:message.author}:{kind:'session',sessionId:message.author});
          return h('article',{key:`${origin ?? ''}:${message.id}`,className:'dshChatMsg'},
            avatar(catalog,person||manager?'human':'agent',person?message.human?.avatar??0:manager?portraits.avatars.manager??2:portraits.avatars[ref]??agentIndex(origin,message.author),alias),
            h('div',{className:'dshChatMsgHead'},
              h('strong',{className:'dshChatMsgAuthor',dir:'auto'},alias),
              person ? h('span',{className:'dshChatOrigin',title:origin?`${device} · ${origin}`:device},
                h('svg',{width:14,height:14,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,'aria-hidden':true},h('rect',{x:3,y:4,width:18,height:13,rx:2}),h('path',{d:'M8 21h8m-4-4v4'})),h('bdi',null,device))
                : h('span',{className:'dshChatAgentLabel',title:origin},t('agentLabel')),
              Number.isFinite(date.getTime()) && h('time',{dateTime:date.toISOString(),title:date.toLocaleString(),className:'dshChatMsgTime'},date.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})),
              (message.mentions ?? []).map(ref=>{
                const target=members.find(item=>memberReference(item)===ref);
                return h('span',{key:ref,className:'dshChatRoomBadge',title:ref},`@${target?(isTeamMember(target)?'TeamAgent':nameOf(target)):ref}`);
              })),
            h('div',{className:'dshChatMsgText',dir:'auto'},message.text));
        };
        return h("div", { className: "dshChatRoomsMain" },
          h("div", { className: "dshChatThread" },
            h("header", { className: "dshChatRoomHead" },
              h("div", { className: "dshChatHeadRow" },
                h("h2", { className: "dshChatThreadTitle" }, room.name ?? room.id),
                h("span", { className: "dshChatThreadMeta" }, `${members.length} ${t(members.length === 1 ? "roomMemberOne" : "roomMemberCount")}${room.distributed ? ` · ${t("distributed")}` : room.hostId ? ` · ${t("woven")}` : ""}${revoked ? ` · ${t("teamRevoked")}` : ""}`),
                room.distributed && !revoked && h("button", { type: "button", className: "dshChatMentionChip", disabled: syncing, onClick: sync, "aria-label": t(syncing ? "working" : "syncTeam"),
                  title: room.sync ? (revoked ? t("teamRevoked") : `${t("teamRecent")} ${room.sync.connected}/${room.sync.peers} · ${t("teamPending")} ${room.sync.pending}`) : undefined }, t(syncing ? "working" : "syncTeam"))
              ),
              (visibleMembers.length > 0 || owner) && h("div", { className: "dshChatHeadMembers", role: "group", "aria-label": t("members") },
                visibleMembers.map(memberChip),
                (hiddenMembers.length > 0 || owner) && h("div", { className: "dshChatMemberMenuWrap" },
                  h("button", { type: "button", className: "dshChatIconButton", "aria-label": t("moreMembers"), "aria-haspopup": "menu", "aria-expanded": memberMenu, title: t("moreMembers"), onClick: () => setMemberMenu(v => !v) }, "…"),
                  memberMenu && h("div", { className: "dshChatMemberMenu", role: "menu" },
                    hiddenMembers.map(m => h("button", { key: chipRef(m), type: "button", role: "menuitem", className: "dshChatMemberMenuItem", onClick: () => { setMemberMenu(false); openMember(m); } }, chipAvatar(m), h("span", null, chipName(m)))),
                    hiddenMembers.length > 0 && owner && h("div", { className: "dshChatMemberMenuSep", role: "separator" }),
                    owner && h("button", { type: "button", role: "menuitem", className: "dshChatMemberMenuItem", onClick: () => { setMemberMenu(false); setAdding(true); reloadRoster(); } }, h(PlusIcon), h("span", null, t("addMember")))
                  )
                )
              )
            ),
            alert(syncError),
            h("div", { ref: scroll, className: "dshChatStream dshChatTimeline" },
              messages.length === 0 && h("p", { className: "dshChatHint" }, t("startConversation")),
              messages.map(renderMessage)
            ),
            revoked ? alert(error) : h("form", { onSubmit: send, className: "dshChatComposerArea" },
              h("div", { className: "dshChatComposerCard" },
                (members.length > 0 || logical.length > 0) && h("div", { className: "dshChatMentionBar", role: "group", "aria-label": t("mentionSession") }, [...members.map(member => {
                  const ref = memberReference(member), pressed = selected.includes(ref), state = runtimeState(member), available = online.has(ref);
                  const label = isTeamMember(member) ? "TeamAgent" : nameOf(member);
                  const duplicate = members.some(other => other !== member && (isTeamMember(other) ? "TeamAgent" : nameOf(other)) === label);
                  const suffix = duplicate && !isTeamMember(member) ? ` · ${member.hostId?.slice(0, 6) ?? t("thisHost")} / ${member.sessionId.slice(-6)}` : "";
                  return h("button", { key: ref, type: "button", disabled: sending || (!available && !pressed), "aria-pressed": pressed, onClick: () => toggle(ref), title: `${ref} · ${state}`, className: "dshChatMentionChip" }, `${pressed ? "✓ " : ""}@${label}${suffix}${available ? (state === "unknown" ? ` · ${t("unknown")}` : "") : ` · ${t("offline")}`}`);
                }), ...logical.map(item => {
                  const pressed = selected.includes(item.ref);
                  return h("button", { key: item.ref, type: "button", disabled: sending, "aria-pressed": pressed, onClick: () => toggle(item.ref), title: item.ref, className: "dshChatMentionChip" }, `${pressed ? "✓ " : ""}@${item.name} · ${t("memberLost")}`);
                })]),
                members.length > 0 && stale && h("div", { className: "dshChatHint", role: "status" }, t("staleSelection")),
                h("div", { className: "dshChatComposerRow" },
                  h("textarea", { value: draft, disabled: sending, onChange: event => setDraft(event.target.value),
                    onKeyDown: event => {
                      if (event.key !== "Enter" || !event.shiftKey) return;
                      if (event.isComposing || event.nativeEvent?.isComposing || event.keyCode === 229) return;
                      event.preventDefault(); void send(event);
                    },
                    rows: 2, placeholder: `${t("message")} ${room.name ?? ""}`, "aria-label": t("message"), className: "dshChatComposerInput" }),
                  h("button", { type: "submit", disabled: stale || sending || !draft.trim(), "aria-label": t("send"), className: "dshChatSend" }, sending ? "…" : h(SendIcon))
                )
              ),
              error && h("p", { className: "dshChatError", role: "alert", style: { marginTop: 8 } }, error)
            )
          ),
          h('div',{className:'dshChatTabsWrap'},
            h('div',{className:'dshChatTabsBar'},
              h(SegmentedTabs,{items:tabs,value:panel,onChange:setPanel,label:t('groupRail'),size:'sm'}),
              h('button',{type:'button',className:'dshChatIconButton',style:{marginInlineStart:'auto'},'aria-label':t('roomSettings'),title:t('roomSettings'),'aria-haspopup':'dialog',onClick:e=>onOpenSettings?.('room',e?.currentTarget)},h(GearIcon)),
              h('span',{hidden:true,'aria-live':'polite'},t(panel))
            ),
            h('div',{role:'tabpanel',id:`dsh-chat-panel-${panel}`,'aria-labelledby':`dsh-chat-tab-${panel}`,className:'dshChatTabPanel'},
              panel==='agenda'&&h(TeamCalendar,{key:'agenda',panel:'agenda',room,onRoomsChanged,onClose:closePanel}),
              panel==='overview'&&h(OverviewPane,{room,members,team,agent,devices}),
              panel==='memory'&&h(MemoryPane,{team,setTeam,onTeamChanged:reloadRoster}),
              panel==='members'&&h(MemberPane,{room,devices,open,catalog,portraits,onPortrait,onClose:closePanel,onRoomsChanged,roster,rosterError,onRetryRoster:reloadRoster,reloadRoster,onAdd:()=>{setAdding(true);reloadRoster();},team,agent,teamBusy,teamAction})
            )
          ),
          adding&&h(AddMember,{room,members,roster,onClose:()=>setAdding(false),onChanged:async()=>{await onRoomsChanged?.();reloadRoster();}})
        );
      }

      const weave = async (endpoint, args, signal) => result(await postSettings(endpoint, args, signal, "/api/dsh-weave"));
      const failure = error => [404, 405].includes(error.status) ? t("noWeave") : String(error.message ?? error);
      const alert = text => text && h("p", { role: "alert", className: "dshChatError" }, text);
      const action = (label, onClick, disabled) => h("button", { className: "dshChatRoomsNew", type: "button", disabled, onClick }, t(label));

      const routeName = kind => ({ lan: t("lan"), tailscale: "Tailscale", bonjour: "Bonjour", iroh: "Iroh" })[kind] ?? t("unknown");
      const routeFlags = data => ({ lan: data.lan === true, tailscale: data.tailscale === true, bonjour: data.lan === true && data.bonjour === true });
      const endpointText = ({ address, port }) => `${address.includes(":") ? `[${address}]` : address}:${port}`;
      const toggleField = (label, checked, onChange, disabled) => h("label", { className: "dshChatToggle", key: label },
        h("input", { type: "checkbox", "aria-label": label, checked, disabled, onChange: e => onChange(e.target.checked) }), label);

      // Client feedback only. The transport must independently validate both address and identity.
      function privateIP(value) {
        if (value.includes(":")) {
          try { return new URL(`http://[${value}]/`).hostname.startsWith("[fd7a:115c:a1e0:") && /^[a-f0-9:]+$/i.test(value); }
          catch { return false; }
        }
        const parts = value.split(".");
        if (parts.length !== 4 || parts.some(octet => !/^(0|[1-9]\d{0,2})$/.test(octet) || Number(octet) > 255)) return false;
        const [a, b] = parts.map(Number);
        return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
      }

      function DirectPair({ host, routes, busy, run, refresh, close, reload }) {
        const [fields, setFields] = React.useState({ hostId: host?.hostId ?? "", address: "", port: "" });
        const [verified, setVerified] = React.useState(false);
        const [added, setAdded] = React.useState(false);
        const [error, setError] = React.useState("");
        const edit = changes => {
          setFields(current => ({ ...current, ...changes }));
          setVerified(false); setAdded(false); setError("");
        };
        const hostId = host?.hostId ?? fields.hostId.trim().toLowerCase();
        const address = fields.address.trim(), port = Number(fields.port);
        const invalid = {
          hostId: !/^[a-f0-9]{64}$/i.test(hostId) && "invalidKey",
          address: !privateIP(address) && "invalidIP",
          port: (!/^\d{1,5}$/.test(fields.port) || port < 1 || port > 65535) && "invalidPort"
        };
        const valid = !Object.values(invalid).some(Boolean);
        const input = (field, label, readOnly = false) => h("label", null, t(label),
          h("input", { type: "text", className: "dshChatInput", "aria-label": t(label), inputMode: field === "port" ? "numeric" : "text",
            spellCheck: false, autoComplete: "off", readOnly, disabled: busy, value: readOnly ? host.hostId : fields[field],
            "aria-invalid": Boolean(fields[field] && invalid[field]), "aria-describedby": fields[field] && invalid[field] ? `dshChat-${field}-error` : undefined,
            onChange: readOnly ? undefined : e => edit({ [field]: e.target.value }) }),
          fields[field] && invalid[field] && h("span", { className: "dshChatError", id: `dshChat-${field}-error` }, t(invalid[field])));
        const discovered = (routes?.bonjour ? routes.discovered ?? [] : []).filter(item => !host || item.hostId === host.hostId);
        return h("details", null, h("summary", null, t(host ? "addRoute" : "directPair")),
          h("div", { className: "dshChatRoutes" },
            routes?.bonjour && h("p", null, t(discovered.length ? "discovered" : "noneFound")),
            discovered.map(item => h("button", { type: "button", className: "dshChatRoomsNew", key: `${item.hostId}:${endpointText(item)}`, disabled: busy,
              onClick: () => edit({ hostId: item.hostId, address: item.address, port: String(item.port) }) }, `${endpointText(item)} · ${item.hostId.slice(0, 12)}…`)),
            routes?.bonjour && action("reloadRoutes", reload, busy || !reload),
            input("hostId", "peerKey", Boolean(host)),
            !host && hostId && !invalid.hostId && h("code", null, hostId.match(/.{8}/g).join(" ")),
            h("div", { className: "dshChatAddress" }, input("address", "peerAddress"), input("port", "peerPort")),
            toggleField(t("verifyKey"), verified, setVerified, busy || !valid),
            action(host ? "addRoute" : "directTrust", () => {
              if (!verified || !valid) return;
              return run(async signal => {
                try {
                  await weave("trustDirect", { hostId, address, port }, signal);
                  if (signal.aborted) return;
                  refresh();
                  edit({ address: "", port: "" }); setAdded(true);
                } catch (err) { if (!signal.aborted) setError(failure(err)); }
              });
            }, busy || !valid || !verified), alert(error), added && h("p", { role: "status" }, t(host ? "addedRoute" : "paired"))));
      }

      // Read configured relay policy and route selection only. Generating a ticket
      // would itself start Iroh, and a selected route is not proof of connectivity.
      function NetworkSettings({ refresh }) {
        const [routes, setRoutes] = React.useState(null);
        const [status, setStatus] = React.useState(null);
        const [selected, setSelected] = React.useState(null);
        const [flags, setFlags] = React.useState(() => routeFlags({}));
        const [error, setError] = React.useState("");
        const [busy, setBusy] = React.useState(true);
        const [saved, setSaved] = React.useState(false);
        const lifecycle = React.useRef(null);
        const load = async (signal, changes) => {
          setError(""); setBusy(true); setSaved(false);
          try {
            // Toggling a route autosaves. Do not abort that write when the
            // dialog unmounts (blur-on-close fires just before the click).
            const data = await weave(changes ? "configureRoutes" : "routes", changes ?? {}, changes ? undefined : signal);
            if (signal.aborted) return;
            setRoutes(data); setFlags(routeFlags(data));
            if (changes) { refresh(); setSaved(!data.error); }
            const [info, peers] = await Promise.allSettled([weave("status", {}, signal), weave("endpoints", {}, signal)]);
            if (signal.aborted) return;
            setStatus(info.value ?? null);
            setSelected(peers.value?.endpoints?.filter(peer => peer.routes?.some(r => r.kind === "iroh" && r.active)).length ?? null);
          } catch (err) {
            if (!signal.aborted) { setError(failure(err)); setRoutes(null); setStatus(null); setSelected(null); }
          } finally { if (!signal.aborted) setBusy(false); }
        };
        React.useEffect(() => {
          const ctrl = new AbortController(); lifecycle.current = ctrl;
          void load(ctrl.signal);
          return () => ctrl.abort();
        }, []);
        const missing = ["lan", "tailscale"].filter(kind => routes?.[kind] && !routes.local?.some(item => item.kind === kind));
        return h("section", { className: "dshChatDevice" },
          h("div", { className: "dshChatRoutes" },
            h("strong", null, t("localRoutes")), h("p", null, t("routesHint")),
            h("div", { className: "dshChatRouteActions" }, ["lan", "tailscale", "bonjour"].map(key => toggleField(routeName(key), flags[key], checked => {
              if (busy || !routes) return;
              const next = routeFlags({ ...flags, [key]: checked });
              setSaved(false); setFlags(next); void load(lifecycle.current.signal, next);
            }, busy || !routes || (key === "bonjour" && !flags.lan)))),
            h("div", { className: "dshChatRouteActions" }, action("reloadRoutes", () => load(lifecycle.current.signal), busy)),
            alert(error || routes?.error),
            h("div", { role: "status", className: "dshChatSaveState" }, busy ? t("working") : saved ? t("saved") : "\u00a0")),
          routes && h("div", { className: "dshChatRoutes" }, h("strong", null, t("listeners")),
            routes.local?.length ? h("ul", null, routes.local.map(item => h("li", { key: `${item.kind}:${endpointText(item)}` }, `${routeName(item.kind)} · ${endpointText(item)}`)))
              : !missing.length && h("p", null, t("noListeners")),
            missing.map(kind => h("p", { key: kind }, `${routeName(kind)} · ${t("noInterface")}`))),
          h("div", { className: "dshChatRoutes" }, h("strong", null, "Iroh"),
            h("ul", null, [["relayMode", status?.relayMode], ["pairedCount", status?.peerCount], ["irohSelected", selected]].map(([label, value]) =>
              h("li", { key: label }, `${t(label)}: ${value ?? t("unknown")}`)))));
      }

      function DeviceSettings({ host, refresh, close }) {
        const [pair, setPair] = React.useState(null);
        const [routes, setRoutes] = React.useState(null);
        const [routeError, setRouteError] = React.useState("");
        const [loading, setLoading] = React.useState(true);
        const [copied, setCopied] = React.useState(false);
        const [draft, setDraft] = React.useState("");
        const [busy, setBusy] = React.useState(false);
        const [error, setError] = React.useState("");
        const [confirm, setConfirm] = React.useState(false);
        const [hostName, setHostName] = React.useState("");
        const [savedHostName, setSavedHostName] = React.useState("");
        const [nameSaved, setNameSaved] = React.useState(false);
        const [paired, setPaired] = React.useState(false);
        const lifecycle = React.useRef(null);
        const loadPair = async signal => {
          setPair(null); setCopied(false);
          const value = await weave("pairCode", {}, signal);
          if (!signal.aborted) setPair(value);
        };
        const loadRoutes = async signal => {
          setRouteError("");
          try {
            const data = await weave("routes", {}, signal);
            if (!signal.aborted) setRoutes(data);
          } catch (err) { if (!signal.aborted) setRouteError(failure(err)); }
        };
        React.useEffect(() => {
          const ctrl = new AbortController(); lifecycle.current = ctrl;
          const load = host ? Promise.resolve() : loadPair(ctrl.signal);
          const nameLoad = host ? Promise.resolve() : weave("hostName", {}, ctrl.signal)
            .then(value => { if (!ctrl.signal.aborted) { setHostName(value?.hostName ?? ""); setSavedHostName(value?.hostName ?? ""); } }).catch(() => {});
          void Promise.all([loadRoutes(ctrl.signal), load.catch(err => { if (!ctrl.signal.aborted) setError(failure(err)); }), nameLoad])
            .then(() => { if (!ctrl.signal.aborted) setLoading(false); });
          return () => ctrl.abort();
        }, [host?.hostId]);
        const run = async task => {
          if (busy) return;
          setBusy(true); setError("");
          const { signal } = lifecycle.current;
          try { await task(signal); }
          catch (err) { if (!signal.aborted) setError(failure(err)); }
          finally { if (!signal.aborted) setBusy(false); }
        };
        const reload = () => run(async signal => {
          await loadRoutes(signal);
          if (!signal.aborted && !host) await loadPair(signal);
        });
        const saveHostName = async () => {
          if (busy || !hostName.trim() || hostName.trim() === savedHostName) return;
          await run(async signal => {
            const value = await weave("setHostName", { hostName: hostName.trim() });
            if (!signal.aborted) {
              const next = value?.hostName ?? hostName.trim();
              setHostName(next); setSavedHostName(next); setNameSaved(true); refresh();
            }
          });
        };
        const direct = h(DirectPair, { host, routes, busy, run, refresh, close, reload: loading ? undefined : reload });
        if (!host) return h("section", { className: "dshChatDevice" },
          h("div", { className: "dshChatSettingsRow" },
            h("div", { className: "dshChatSettingsRowText" }, h("label", { className: "dshChatSettingsRowTitle", htmlFor: "dshChatHostName" }, t("hostNameLabel"))),
            h("div", { className: "dshChatSettingsRowControl" },
              h("input", { id: "dshChatHostName", className: "dshChatInput", "aria-label": t("hostNameLabel"), value: hostName, disabled: busy, maxLength: 80,
                onChange: e => { setHostName(e.target.value); setNameSaved(false); },
                onKeyDown: e => { if (e.key === "Enter") { e.preventDefault(); void saveHostName(); } } }),
              h("button", { type: "button", className: "dshChatSettingsButton", disabled: busy || !hostName.trim() || hostName.trim() === savedHostName || nameSaved,
                "aria-busy": busy || undefined, onClick: () => void saveHostName() }, t(nameSaved ? "saved" : "profileSave")))),
          h("p", { className: "dshChatSettingsDescription" }, t("pairHint")), alert(error), alert(routeError || routes?.error),
          loading && h("p", { role: "status" }, t("working")),
          h("div", { className: "dshChatCodeField" },
            h("label", { htmlFor: "dshChatPairingCode" }, t("ticket")),
            h("div", { className: "dshChatCodeBox" },
              h("textarea", { id: "dshChatPairingCode", readOnly: true, rows: 3, value: pair?.code ?? "", className: "dshChatInput", onFocus: e => e.target.select() }),
              h("button", { type: "button", className: "dshChatIconButton dshChatCodeCopy", disabled: !pair?.code || busy,
                "aria-label": t(copied ? "copied" : "copy"), title: t(copied ? "copied" : "copy"),
                onClick: () => run(async () => { await navigator.clipboard.writeText(pair.code); setCopied(true); }) },
                  copied ? h(CheckIcon) : h(CopyIcon))),
            h("p", { className: "dshChatSettingsDescription" }, t("codeHint"))),
          h("label", null, t("otherTicket"), h("textarea", { rows: 3, disabled: busy, value: draft, autoComplete: "off", spellCheck: false, className: "dshChatInput", onChange: e => setDraft(e.target.value) })),
          action("trust", () => run(async signal => {
            await weave("trust", { ticket: draft.trim() }, signal);
            if (!signal.aborted) { setDraft(""); setPaired(true); refresh(); }
          }), busy || !draft.trim()), paired && h("p", { role: "status" }, t("paired")),
          direct, h("p", { className: "dshChatHint" }, t("pairNetworkHint")));
        return h("section", { className: "dshChatDevice" },
          h("strong", { className: "dshChatDeviceName" }, host.hostName), alert(error),
          h("div", { className: "dshChatRoutes" }, h("strong", null, t("routeList")),
            host.routes?.length ? h("ul", null, host.routes.map((route, index) => h("li", { key: `${route.kind}:${index}` },
              `${routeName(route.kind)} · ${t(route.active ? "activeRoute" : "inactiveRoute")}${Number.isFinite(route.latencyMs) ? ` · ${Math.round(route.latencyMs)} ms` : ""}`))) : t("unknown"),
            alert(routeError || routes?.error), direct),
          confirm ? h("div", null, t("confirm"), action("cancel", () => setConfirm(false), busy), action("untrust", () => run(async signal => {
            await weave("untrust", { peerId: host.hostId }, signal);
            if (!signal.aborted) { setConfirm(false); refresh(); }
          }), busy)) : action("untrust", () => setConfirm(true), busy));
      }

      // Native DSH presentation primitives only. Never resolve a peer id through the local session service.
      function DirectSession({ host, workspace, session, rooms, reload }) {
        const target = { hostId: host.hostId, sessionId: String(session.id) };
        const [history, setHistory] = React.useState(null);
        const [error, setError] = React.useState("");
        const [issue, setIssue] = React.useState("");
        const [draft, setDraft] = React.useState("");
        const [busy, setBusy] = React.useState(false);
        const [roomId, setRoomId] = React.useState("");
        const [shareHistory, setShareHistory] = React.useState(false);
        const [revision, update] = React.useState(0);
        const stream = React.useRef(null), stick = React.useRef(true);
        const lifetime = React.useRef(null);
        React.useEffect(() => {
          const ctrl = new AbortController(); lifetime.current = ctrl;
          return () => ctrl.abort();
        }, []);
        React.useEffect(() => {
          const ctrl = new AbortController(); let timer;
          const poll = async () => {
            try {
              const data = await call("remoteHistory", target, ctrl.signal);
              if (!ctrl.signal.aborted) { setHistory(data); setIssue(""); }
            } catch (err) { if (!ctrl.signal.aborted) { setHistory(null); setIssue(failure(err)); } }
            if (!ctrl.signal.aborted) timer = setTimeout(poll, 4000);
          };
          void poll();
          return () => { ctrl.abort(); clearTimeout(timer); };
        }, [revision]);
        React.useEffect(() => { if (stream.current && stick.current) stream.current.scrollTop = stream.current.scrollHeight; }, [history]);
        const choices = rooms.filter(r => !r.hostId && !r.sync?.revoked && !r.members?.some(m => m.hostId === target.hostId && m.sessionId === target.sessionId));
        const inviteRoom = choices.find(r => r.id === roomId);
        const submit = async invite => {
          if (busy || !history?.canSend || (invite ? !inviteRoom : !draft.trim())) return;
          const { signal } = lifetime.current;
          setBusy(true); setError("");
          try {
            if (invite) {
              await call("addMember", { roomId, member: { kind: "remote", ...target, alias: session.title || session.id, workspaceTitle: workspace.title, hostName: host.hostName,
                ...(shareHistory && newTeamDevice(inviteRoom, target.hostId) && { shareHistory: true }) } }, signal);
              if (!signal.aborted) { setRoomId(""); setShareHistory(false); await reload(signal); }
            } else {
              await call("remoteSend", { ...target, text: draft.trim() }, signal);
              if (!signal.aborted) { setDraft(""); stick.current = true; update(n => n + 1); }
            }
          } catch (err) { if (!signal.aborted) setError(failure(err)); }
          finally { if (!signal.aborted) setBusy(false); }
        };
        const labels = { code: { copyLabel: t("copy"), copiedLabel: t("copied") }, footnotes: t("notes") };
        return h("section", { className: "dshChatThread" },
          h("header", { className: "dshChatThreadHead", style: { flexWrap: "wrap" } },
            h("div", { style: { minWidth: 0 } }, h("h2", { className: "dshChatThreadTitle" }, session.title || session.id),
              h("p", { className: "dshChatThreadMeta" }, `${host.hostName} / ${workspace.title} · ${t("recent")}`)),
            history?.canSend && choices.length > 0 && h("div", { className: "dshChatComposerRow" },
              h("select", { className: "dshChatInput", "aria-label": t("chooseRoom"), disabled: busy, value: roomId, onChange: e => { setRoomId(e.target.value); setShareHistory(false); } }, h("option", { value: "" }, t("chooseRoom")), choices.map(r => h("option", { key: r.id, value: r.id }, r.name))),
              h("button", { type: "button", className: "dshChatMentionChip", disabled: busy || !inviteRoom, onClick: () => submit(true) }, t("invite"))),
            history?.canSend && historyOption(inviteRoom, target.hostId, shareHistory, setShareHistory, busy)),
          h("div", { className: "dshChatStream", ref: stream, onScroll: e => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48; } },
            alert(issue), !history && !issue && t("loadingMessages"), history?.messages.map((m, key) => h("div", { key, style: { margin: "0 auto 20px", width: "100%", maxWidth: "72ch", overflowWrap: "anywhere" } },
              m.role === "user" ? h(UserMessageBubble, { style: { width: "fit-content", maxWidth: "85%", marginInlineStart: "auto" } }, m.text)
                : /!\[/.test(m.text) ? h("div", { className: "dshChatMsgText" }, m.text) : h(MarkdownText, { text: m.text, labels, omitHtml: true })))),
          alert(error), history && !history.canSend && h("p", { className: "dshChatComposerArea" }, t("read")),
          history?.canSend && h("form", { className: "dshChatComposerArea", onSubmit: e => { e.preventDefault(); void submit(false); } },
            h("div", { className: "dshChatComposerCard" }, h("div", { className: "dshChatComposerRow" },
              h("textarea", { value: draft, maxLength: 4000, disabled: busy, onChange: e => setDraft(e.target.value), className: "dshChatComposerInput", "aria-label": t("message"), placeholder: `${t("message")} ${session.title || session.id}` }),
              h("button", { type: "submit", className: "dshChatSend", disabled: busy || !draft.trim(), "aria-label": t("send") }, h(SendIcon))))));
      }

      function RoomsWelcome({ name, onName, create, creating }) {
        const catalog = useCatalog();
        const faces = [
          { x: '4%', y: '42%', size: 58, turn: -9 },
          { x: '27%', y: '8%', size: 66, turn: 7 },
          { x: '52%', y: '29%', size: 62, turn: -4 },
          { x: '77%', y: '5%', size: 50, turn: 10 },
          { x: '15%', y: '72%', size: 48, turn: 6 },
          { x: '42%', y: '61%', size: 56, turn: -6 },
          { x: '72%', y: '57%', size: 48, turn: 8 }
        ];
        return h('section', { className: 'dshChatWelcome' },
          h('div', { className: 'dshChatWelcomeFaces', 'aria-hidden': true },
            faces.map((face, index) => h('span', {
              key: index, className: 'dshChatWelcomeFace',
              style: { left: face.x, top: face.y, '--size': `${face.size}px`, '--turn': `${face.turn}deg` }
            }, avatar(catalog, 'human', index, 'ABCDEFG'[index])))),
          h('h2', { className: 'dshChatWelcomeTitle' }, t('welcomeTitle')),
          h('p', { className: 'dshChatWelcomeHint' }, t('welcomeHint')),
          h('form', { className: 'dshChatWelcomeForm', onSubmit: create },
            h('input', { className: 'dshChatWelcomeInput', type: 'text', value: name, disabled: creating, autoComplete: 'off',
              placeholder: t('welcomePlaceholder'), 'aria-label': t('welcomePlaceholder'), onChange: e => onName(e.target.value) }),
            h('button', { type: 'submit', className: 'dshChatWelcomeSubmit', disabled: creating || !name.trim(), 'aria-label': t('newRoom') },
              creating ? '…' : h(SendIcon, { size: 16 }))));
      }

      let openRoomsSearch = null;

      function RoomsPage({ renderFactorySlot } = {}) {
        const [rooms, setRooms] = React.useState([]);
        const [selectedId, setSelectedId] = React.useState("");
        const [draftName, setDraftName] = React.useState("");
        const [distributed, setDistributed] = React.useState(false);
        const [weaveReady, setWeaveReady] = React.useState(false);
        const [composing, setComposing] = React.useState(false);
        const [creating, setCreating] = React.useState(false);
        const [error, setError] = React.useState("");
        const reload = React.useCallback(async (signal) => {
          try {
            const next = await call("listRooms", {}, signal);
            if (signal?.aborted) return;
            const list = Array.isArray(next) ? next : [];
            setRooms(list);
            setSelectedId((current) => (current && list.some((room) => room.id === current) ? current : list[0]?.id ?? ""));
          } catch (cause) { if (!signal?.aborted) setError(String(cause?.message ?? cause)); }
        }, []);
        React.useEffect(() => {
          const controller = new AbortController(); let timer;
          const poll = async () => { await reload(controller.signal); if (!controller.signal.aborted) timer = setTimeout(poll, 4000); };
          void poll();
          return () => { controller.abort(); clearTimeout(timer); };
        }, [reload]);
        const [detail, setDetail] = React.useState(false);
        const [target, setTarget] = React.useState(null);
        // Settings are independent of navigation. Keep the existing thread mounted,
        // including its draft, pending requests and scroll position.
        const [modal, setModal] = React.useState(null);
        const [directoryPickerOpen, setDirectoryPickerOpen] = React.useState(false);
        const dialog = React.useRef(null);
        const moreButton = React.useRef(null);
        const menu = React.useRef(null);
        const [menuEdge, setMenuEdge] = React.useState(null);
        const menuOpen = menuEdge !== null;
        const sectionOf = { pair:'pair', sharePermissions:'share', networkTitle:'network' };
        const openItem = title => () => {
          setMenuEdge(null);
          setModal({ section: sectionOf[title] ?? title, trigger: moreButton.current });
        };
        React.useEffect(() => {
          if (!menuOpen || !menu.current) return;
          const panel = menu.current;
          const doc = panel.ownerDocument;
          const outside = e => {
            if (!panel.contains(e.target) && !moreButton.current?.contains(e.target)) setMenuEdge(null);
          };
          const escape = e => {
            if (e.key !== "Escape") return;
            e.preventDefault(); e.stopPropagation();
            setMenuEdge(null); moreButton.current?.focus({ preventScroll: true });
          };
          doc.addEventListener("pointerdown", outside, true);
          doc.addEventListener("focusin", outside, true);
          doc.addEventListener("keydown", escape, true);
          (menuEdge === "last" ? panel.lastElementChild : panel.firstElementChild)?.focus();
          return () => {
            doc.removeEventListener("pointerdown", outside, true);
            doc.removeEventListener("focusin", outside, true);
            doc.removeEventListener("keydown", escape, true);
          };
        }, [menuEdge]);
        const moveItem = event => {
          const entries = Array.from(event.currentTarget.children);
          const current = entries.indexOf(event.target);
          const next = { ArrowUp: current - 1, ArrowDown: current + 1, Home: 0, End: entries.length - 1 }[event.key];
          if (next !== undefined) {
            event.preventDefault(); event.stopPropagation();
            entries[(next + entries.length) % entries.length]?.focus();
          } else if (event.key === "Tab") {
            // Return to the trigger before native Tab moves to the next control.
            moreButton.current?.focus({ preventScroll: true }); setMenuEdge(null);
          }
        };
        const show = section => event => setModal({ section, trigger: event?.currentTarget });
        const dismiss = ({ unpaired = false } = {}) => {
          dialog.current?.close();
          setModal(null);
          setDirectoryPickerOpen(false);
          const trigger = modal?.trigger;
          (trigger?.isConnected && !unpaired ? trigger : moreButton.current)?.focus({ preventScroll: true });
        };
        React.useEffect(() => {
          const node = dialog.current;
          if (!modal || !node) return;
          if (directoryPickerOpen) { if (node.open) node.close(); return; }
          if (!node.open) node.showModal();
          return () => { if (node.open) node.close(); };
        }, [modal, directoryPickerOpen]);
        const [devices, setDevices] = React.useState([]);
        const [query, setQuery] = React.useState("");
        const [searchOpen, setSearchOpen] = React.useState(false);
        const [searchIndex, setSearchIndex] = React.useState(0);
        const searchDialog = React.useRef(null);
        const searchInput = React.useRef(null);
        const openSearch = () => { setQuery(""); setSearchIndex(0); setSearchOpen(true); };
        React.useEffect(() => {
          const node = searchDialog.current;
          if (!searchOpen || !node) return;
          if (!node.open) node.showModal?.();
          searchInput.current?.focus?.({ preventScroll: true });
          return () => { if (node.open) node.close?.(); };
        }, [searchOpen]);
        React.useEffect(() => {
          if (modal) return;
          openRoomsSearch = openSearch;
          return () => { if (openRoomsSearch === openSearch) openRoomsSearch = null; };
        }, [modal]);
        const [issue, setIssue] = React.useState("");
        const [loading, setLoading] = React.useState(true);
        const [epoch, setEpoch] = React.useState(0);
        const refresh = () => setEpoch(n => n + 1);
        React.useEffect(() => {
          const ctrl = new AbortController(); let timer;
          const poll = async () => {
            try {
              const catalogs = await call("remoteSessions", {}, ctrl.signal);
              const { endpoints } = await weave("endpoints", {}, ctrl.signal);
              if (ctrl.signal.aborted) return;
              setWeaveReady(true);
              setDevices(endpoints.map(peer => {
                const host = catalogs.find(item => item.hostId === peer.hostId);
                return { ...peer, hostName: host?.hostName || peer.hostId.slice(0, 12), state: host ? "online" : peer.state, workspaces: host?.workspaces ?? [] };
              }));
              setIssue("");
            } catch (err) { if (!ctrl.signal.aborted) { setIssue(failure(err)); setDevices([]); setWeaveReady(false); } }
            finally { if (!ctrl.signal.aborted) { setLoading(false); timer = setTimeout(poll, 30000); } }
          };
          setLoading(true); void poll();
          return () => { ctrl.abort(); clearTimeout(timer); };
        }, [epoch]);
        const open = next => { setTarget(next); setDetail(true); };
        const close = () => { setTarget(null); setDetail(false); };
        const selectRoom = id => { setSelectedId(id); open(null); };
        const create = async (event) => {
          event.preventDefault();
          const name = draftName.trim();
          if (!name || creating || (distributed && !weaveReady)) return;
          setCreating(true); setError("");
          try {
            const room = await call("createRoom", { request: distributed ? { name, distributed: true } : { name } });
            setDraftName(""); setComposing(false); setDistributed(false);
            if (room?.id) selectRoom(room.id);
            await reload();
          } catch (cause) { setError(String(cause?.message ?? cause)); }
          finally { setCreating(false); }
        };
        const selected = rooms.find((room) => room.id === selectedId);
        const host = devices.find(item => item.hostId === target?.hostId);
        const workspace = host?.workspaces.find(w => w.id === target?.workspaceId);
        const session = workspace?.sessions.find(s => s.id === target?.sessionId);
        const queryText = query.trim().toLowerCase();
        const matches = text => String(text ?? "").toLowerCase().includes(queryText);
        const hint = text => h("p", { className: "dshChatHint" }, text);
        const chevron = h("span", null, h("svg", { width: 14, height: 14, viewBox: "0 0 16 16", "aria-hidden": true }, h("path", { d: "M6 3l5 5-5 5", stroke: "currentColor", strokeWidth: 1.5, fill: "none" })));
        const row = (key, title, icon, onClick, current, meta, indent = 0) => h("button", { key, type: "button", className: "dshChatRoomRow", style: { "--indent": `${indent}px` }, onClick, "aria-current": current || undefined, "aria-label": title, title },
          h("span", { "aria-hidden": true }, icon), h("span", { className: "dshChatRoomName" }, title), meta && h("span", { className: "dshChatRoomsCount" }, meta));
        const deviceRows = devices.map(device => {
          const { hostId, hostName } = device;
          const groups = device.workspaces.map(w => {
            const sessions = w.sessions;
            if (!sessions.length) return null;
            return h("details", { key: w.id },
              h("summary", { className: "dshChatRoomRow", style: { "--indent": "16px" } }, chevron, h("span", { className: "dshChatRoomName" }, w.title)),
              sessions.map(s => row(s.id, s.title || s.id, h(StateDot, { state: s.state === "running" ? "ongoing" : s.state === "idle" ? "done" : "idle" }),
                () => open({ hostId, workspaceId: w.id, sessionId: s.id }), hostId === target?.hostId && s.id === target.sessionId, s.access === "read" ? t("read") : null, 32)));
          }).filter(Boolean);
          const state = ["online", "offline", "connecting"].includes(device.state) ? device.state : "unknown";
          if (!groups.length) return h("div", { key: hostId, className: "dshChatDeviceGroup" },
            h("div", { className: "dshChatRoomRow dshChatDeviceRow", title: hostName },
              h("span", { role: "img", "aria-label": t(state), title: t(state) }, h(StateDot, { state: state === "online" ? "done" : state === "connecting" ? "warning" : "idle" })),
              h("span", { className: "dshChatRoomName" }, hostName)));
          return h("div", { key: hostId, className: "dshChatDeviceGroup" },
            h("details", null,
              h("summary", { className: "dshChatRoomRow", title: hostName }, chevron, h("span", { className: "dshChatRoomName" }, hostName),
                h("span", { className: "dshChatRoomsCount", role: "img", "aria-label": t(state), title: t(state) }, h(StateDot, { state: state === "online" ? "done" : state === "connecting" ? "warning" : "idle" }))),
              groups));
        });
        const searchHits = [];
        if (queryText) {
          for (const room of rooms) {
            const count = room.members?.length ?? 0;
            if (matches(room.name ?? room.id)) searchHits.push({ kind: "room", key: room.id, title: room.name ?? room.id,
              meta: `${count} ${t(count === 1 ? "roomMemberOne" : "roomMemberCount")}`, onPick: () => { setSearchOpen(false); selectRoom(room.id); } });
          }
          for (const device of devices) for (const workspace of device.workspaces) for (const shared of workspace.sessions) {
            if (![device.hostName, workspace.title, shared.title, shared.id].some(matches)) continue;
            searchHits.push({ kind: "session", key: `${device.hostId}:${workspace.id}:${shared.id}`, title: shared.title || shared.id,
              meta: `${device.hostName} · ${workspace.title}`, onPick: () => {
                setSearchOpen(false); open({ hostId: device.hostId, workspaceId: workspace.id, sessionId: shared.id });
              } });
          }
          if (searchHits.length > 30) searchHits.length = 30;
        }
        const activeSearchIndex = Math.min(searchIndex, Math.max(searchHits.length - 1, 0));
        const searchShortcut = ctx.shortcuts?.catalog?.getSnapshot?.()?.find?.(entry => entry.id === "chatrooms.search");
        const searchShortcutLabel = searchShortcut?.keys?.join(" ") ?? "";
        const searchKeyDown = event => {
          if (event.key === "Escape") {
            event.preventDefault(); event.stopPropagation(); setSearchOpen(false);
          } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!searchHits.length) return;
            setSearchIndex(current => (current + (event.key === "ArrowDown" ? 1 : -1) + searchHits.length) % searchHits.length);
          } else if (event.key === "Enter") {
            event.preventDefault();
            searchHits[activeSearchIndex]?.onPick();
          }
        };
        const content = () => {
          if (!target) return selected ? h(RoomChat, { key: selected.id, room: selected, weaveReady, devices, open, onRoomsChanged: reload, onOpenSettings: (section, trigger) => setModal({ section, trigger }) })
            : h(RoomsWelcome, { name: draftName, onName: setDraftName, create, creating });
          if (target.hostId && !host) return hint(t("hostOffline"));
          if (!session) return hint(t("missing"));
          return h(DirectSession, { key: `${host.hostId}:${session.id}`, host, workspace, session, rooms, reload });
        };
        return h("div", { className: "dshChatRooms" },
          h("aside", { className: "dshChatRoomsRail", "data-detail": detail },
            h("div", { className: "dshChatRoomsBrand" },
              h(ChatRoomsMark, { size: 24 }),
              h("span", { className: "dshChatRoomsBrandName" }, t("brand")),
              h("span", { className: "dshChatRoomsBrandBadge", "aria-hidden": true }, "HARNESS")),
            composing
              ? h("form", { className: "dshChatRoomsCompose", style: { flexWrap: "wrap" }, onSubmit: create },
                  h("input", { type: "text", value: draftName, autoFocus: true, onChange: (event) => setDraftName(event.target.value), placeholder: t("newRoomPlaceholder"), "aria-label": t("newRoom"), className: "dshChatInput", style: { flex: 1, minWidth: 0 } }),
                  h("button", { type: "submit", disabled: !draftName.trim() || creating || (distributed && !weaveReady), "aria-label": t("newRoom"), className: "dshChatSend", style: { width: 30, height: 30 } }, creating ? "…" : h(SendIcon, { size: 14 })),
                  h("button", { type: "button", disabled: creating, onClick: () => { setComposing(false); setDraftName(""); setDistributed(false); }, "aria-label": t("cancel"), className: "dshChatIconButton" }, "×"),
                  h("label", { style: { flexBasis: "100%" } }, h("input", { type: "checkbox", "aria-label": t("distributed"), disabled: creating || (!weaveReady && !distributed), checked: distributed, onChange: e => setDistributed(e.target.checked) }), " ", t("distributed")),
                  h("p", { className: "dshChatHint", style: { padding: 0 } }, t("teamHint"))
                )
              : h("button", { type: "button", onClick: () => setComposing(true), className: "dshChatRoomsNew" }, h(PlusIcon), t("newRoom")),
            error && h("p", { className: "dshChatError", role: "alert", style: { margin: "0 12px 8px" } }, error),
            h("div", { className: "dshChatRoomsList" },
              h("div", { className: "dshChatRoomsHead" }, h("h1", { className: "dshChatRoomsTitle" }, t("rooms")),
                h("button", { className: "dshChatIconButton", type: "button", "aria-label": t("search"), title: t("search"), "aria-haspopup": "dialog",
                  "aria-expanded": searchOpen, "aria-keyshortcuts": searchShortcut?.aria, onClick: openSearch }, h(SearchIcon))),
              rooms.map(r => row(r.id, r.name ?? r.id, h(RoomsIcon, { size: 16 }), () => selectRoom(r.id), !target && selectedId === r.id, String(r.members?.length ?? 0))),
              h("div", { className: "dshChatRoomsHead" }, h("h2", { className: "dshChatRoomsTitle" }, t("devices")),
                h("button", { className: "dshChatIconButton", type: "button", disabled: loading, title: t("refresh"), "aria-label": t("refresh"), onClick: refresh }, "↻")),
              issue ? hint(issue) : !devices.length && (loading ? hint(t("lookingHosts"))
                : h("button", { type: "button", className: "dshChatRoomRow", onClick: openItem("pair") },
                    h("span", { "aria-hidden": true }, h(PlusIcon, { size: 16 })), h("span", { className: "dshChatRoomName" }, t("pair")))), deviceRows
            ),
            h("div", { className: "dshChatRoomsFoot" },
              h("button", { type: "button", ref: moreButton, className: "dshChatRoomRow", "aria-haspopup": "menu", "aria-expanded": menuOpen, "aria-label": t("more"),
                onClick: () => setMenuEdge(menuOpen ? null : "first"), onKeyDown: e => {
                  if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
                  e.preventDefault(); setMenuEdge(e.key === "ArrowUp" ? "last" : "first");
                } },
                h("span", { "aria-hidden": true }, h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "currentColor" },
                  [3,8,13].map(cx => h("circle", { key:cx, cx, cy:8, r:1.15 })))), h("span", { className: "dshChatRoomName" }, t("more"))),
              menuOpen && h("div", { role:"menu", ref: menu, className:"dshChatMoreMenu", "aria-label":t("more"), onKeyDown: moveItem },
                [["pair", "M12 5v14M5 12h14"], ["sharePermissions", "M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z M8.5 11.5l2.5 2.5 4.5-5"],
                  ["networkTitle", "M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20"]].map(([title,path]) =>
                  h("button", { key:title, type:"button", role:"menuitem", tabIndex:-1, className:"dshChatRoomRow", "aria-label":t(title), "aria-haspopup":"dialog", onClick:openItem(title) },
                    h("span", { "aria-hidden":true }, h("svg", { width:16, height:16, viewBox:"0 0 24 24", fill:"none", stroke:"currentColor", strokeWidth:1.65, strokeLinecap:"round", strokeLinejoin:"round" }, h("path", { d:path }))),
                    h("span", { className:"dshChatRoomName" }, t(title))))),
              h(ProfileButton, { onClick: show("profile") })
            )
          ),
          h("div", { className: "dshChatContent" }, h("button", { type: "button", className: "dshChatBack dshChatRoomsNew", onClick: close }, t("back")), content()),
          modal && h("dialog", { ref: dialog, className: "dshChatDialog dshChatSettingsDialog", "aria-label": t("settingsTitle"),
            onCancel: e => { e.preventDefault(); dismiss(); }, onClick: e => { if (e.target === e.currentTarget) dismiss(); } },
            h(RoomsSettings, { section: modal.section, onSection: section => setModal(current => current && { ...current, section }),
              dismiss, devices, refresh, rooms, room: selected ?? null, onSelectRoom: selectRoom, members: selected?.members ?? [], weaveReady, onRoomsChanged: reload, renderFactorySlot, onDirectoryPickerOpenChange: setDirectoryPickerOpen }))
          , searchOpen && h("dialog", { ref: searchDialog, className: "dshChatSearchDialog", "aria-label": t("searchQuick"),
            onCancel: e => { e.preventDefault(); setSearchOpen(false); },
            onClick: e => { if (e.target === e.currentTarget) setSearchOpen(false); } },
            h("div", { className: "dshChatSearchField" },
              h("span", { className: "dshChatSearchGlyph", "aria-hidden": true }, h(SearchIcon, { size: 18 })),
              h("input", { ref: searchInput, className: "dshChatSearchInput", type: "search", value: query,
                placeholder: t("search"), "aria-label": t("search"), role: "combobox", "aria-expanded": true,
                "aria-autocomplete": "list", "aria-controls": "dshChatSearchResults",
                "aria-activedescendant": searchHits.length ? `dshChatSearchResult_${activeSearchIndex}` : undefined,
                autoComplete: "off", spellCheck: false,
                onChange: e => { setQuery(e.target.value); setSearchIndex(0); }, onKeyDown: searchKeyDown }),
              searchShortcutLabel && h("kbd", { className: "dshChatSearchKbd", "aria-hidden": true }, searchShortcutLabel)),
            !queryText ? h("p", { className: "dshChatSearchMessage" }, t("searchEmpty"))
              : !searchHits.length ? h("p", { className: "dshChatSearchMessage", role: "status" }, t("searchNoMatches"))
                : h("div", { id: "dshChatSearchResults", className: "dshChatSearchResults", role: "listbox", "aria-label": t("searchQuick") },
                    searchHits.flatMap((hit, index) => [
                      (index === 0 || searchHits[index - 1].kind !== hit.kind) && h("div", { key: `group-${index}`, className: "dshChatSearchGroup", role: "presentation" },
                        hit.kind === "room" ? t("rooms") : t("sessions")),
                      h("button", { key: `${hit.kind}:${hit.key}`, id: `dshChatSearchResult_${index}`, type: "button", role: "option",
                        "aria-selected": index === activeSearchIndex, className: "dshChatSearchResult" + (index === activeSearchIndex ? " dshChatSearchResultActive" : ""),
                        onMouseEnter: () => setSearchIndex(index), onClick: hit.onPick },
                        h("span", { className: "dshChatSearchResultIcon", "aria-hidden": true }, hit.kind === "room" ? h(RoomsIcon, { size: 16 }) : "↗"),
                        h("span", { className: "dshChatSearchResultText" },
                          h("span", { className: "dshChatSearchResultTitle" }, hit.title),
                          h("span", { className: "dshChatSearchResultMeta" }, hit.meta)))
                    ])))
        );
      }
      // TeamAgent storage belongs to the local Profile: one path setting and
      // the directories derived from it. The root is locked once a TeamAgent
      // exists, because moving it would strand live session working directories
      // and split each room's authoritative transcript.
      function TeamSettingsCard({ renderFactorySlot, onDirectoryPickerOpenChange } = {}) {
        const [data, setData] = React.useState(null);
        const [error, setError] = React.useState('');
        const [root, setRoot] = React.useState('');
        const [busy, setBusy] = React.useState(false);
        const [saved, setSaved] = React.useState(false);
        const [pickingDirectory, setPickingDirectory] = React.useState(false);
        const lifecycle = React.useRef(null);
        const setPickerVisible = visible => { setPickingDirectory(visible); onDirectoryPickerOpenChange?.(visible); };
        React.useEffect(() => () => { onDirectoryPickerOpenChange?.(false); }, []);
        React.useEffect(() => {
          const ctrl = new AbortController(); lifecycle.current = ctrl;
          call('teamSettings', {}, ctrl.signal).then(value => {
            if (ctrl.signal.aborted) return;
            setData(value); setRoot(value?.root ?? '');
          })
            .catch(err => { if (!ctrl.signal.aborted) setError(String(err?.message ?? err)); });
          return () => ctrl.abort();
        }, []);
        const locked = (data?.teamAgents?.length ?? 0) > 0;
        const dirty = Boolean(data) && root.trim() !== data.root;
        const directoryPickerAvailable = typeof renderFactorySlot === 'function';
        const save = async event => {
          event?.preventDefault?.();
          if (busy || locked || !root.trim() || !dirty) return;
          setBusy(true); setError(''); setSaved(false);
          const { signal } = lifecycle.current;
          try {
            // The save belongs to the submitted value, not the dialog lifetime.
            const value = await call('setTeamAgentsDir', { teamAgentsDir: root.trim() });
            if (!signal.aborted) { setData(value); setRoot(value.root); setSaved(true); }
          } catch (err) { if (!signal.aborted) setError(String(err?.message ?? err)); }
          finally { if (!signal.aborted) setBusy(false); }
        };
        return h('section', { className: 'dshChatSettingsGroup' },
          h('h3', { className: 'dshChatSettingsGroupTitle' }, t('teamAgentsTitle')),
          !data ? h('p', { role: 'status', className: 'dshChatHint' }, t('working'))
            : h('form', { className: 'dshChatSettingsCard dshChatSettingsForm', onSubmit: save },
                h('div', { className: 'dshChatSettingsRow' },
                  h('div', { className: 'dshChatSettingsRowText' },
                    h('label', { className: 'dshChatSettingsRowTitle', htmlFor: 'dshChatTeamAgentsDir' }, t('teamAgentsRoot')),
                    h('span', { className: 'dshChatSettingsRowDescription' }, t(locked ? 'teamAgentsRootLocked' : 'teamAgentsRootHint'))),
                  h('div', { className: 'dshChatSettingsRowControl' },
                    h('div', { className: 'dshChatDirectoryField' },
                      h('input', { id: 'dshChatTeamAgentsDir', className: 'dshChatInput', 'aria-label': t('teamAgentsRoot'), value: root, disabled: busy || locked, spellCheck: false,
                        onChange: e => { setRoot(e.target.value); setSaved(false); setError(''); } }),
                      directoryPickerAvailable && h('button', { type: 'button', className: 'dshChatIconButton dshChatDirectoryPick',
                        'aria-label': t('chooseDirectory'), title: t('chooseDirectory'), 'aria-haspopup': 'dialog',
                        disabled: busy || locked, onClick: () => setPickerVisible(true) }, h(FolderIcon))),
                    h('button', { type: 'submit', className: 'dshChatSettingsButton', disabled: busy || locked || !dirty,
                      'aria-busy': busy || undefined }, t(saved ? 'saved' : 'profileSave')))),
                data.teamAgents.length > 0 && h('div', { className: 'dshChatSettingsRows' },
                  h('div', { className: 'dshChatSettingsRowText' }, h('span', { className: 'dshChatSettingsRowTitle' }, t('teamAgentsList'))),
                  data.teamAgents.map(agent => h('div', { key: agent.roomId, className: 'dshChatSettingsDirectoryRow' },
                    h('span', null, agent.name || agent.roomId), h('code', null, agent.dir))))),
          directoryPickerAvailable && renderFactorySlot('directory.browser', {
            open: pickingDirectory, busy,
            onPicked: path => {
              setPickerVisible(false);
              if (path !== root) { setRoot(path); setSaved(false); setError(''); }
            },
            onCancel: () => setPickerVisible(false),
            onError: message => { setPickerVisible(false); setError(String(message ?? '')); },
          }, { fallback: null }),
          error && h('p', { role: 'alert', className: 'dshChatError' }, error));
      }
      function RoomsIcon({ size, active }) {
        return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: active ? 2 : 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
          h("path", { d: "M4 5h16v11H8l-4 4z" }));
      }
      function ChatRoomsMark({ size = 22 }) {
        return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true, className: "dshChatRoomsBrandMark" },
          h("path", {
            fill: "currentColor",
            fillRule: "evenodd",
            clipRule: "evenodd",
            d: "M5 3.5h14A3.5 3.5 0 0 1 22.5 7v6a3.5 3.5 0 0 1-3.5 3.5h-5.7L7.6 20.7a.8.8 0 0 1-1.25-.65V16.5H5A3.5 3.5 0 0 1 1.5 13V7A3.5 3.5 0 0 1 5 3.5Zm3.2 6.25a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7Zm4.8 0a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7Zm4.8 0a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7Z"
          }));
      }
      ctx.effect(() => {
        const disposeRail = ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: ROOMS_PANEL_ID, order: 20, label: () => t("rooms") }, RoomsIcon));
        const disposePage = ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: ROOMS_PANEL_ID }, RoomsPage));
        return () => { disposeRail(); disposePage(); };
      }, "dsh-chat: rooms panel");
      ctx.effect(() => {
        const shortcuts = ctx.shortcuts ?? ctx.get?.("shortcuts");
        if (!shortcuts?.register) return () => {};
        // DSH reserves plain Mod+K for its own Search sessions (and rejects
        // plain Mod+K defaults on Web). Use the next allowed primary chord so
        // the ChatRooms search never disables that native command.
        const binding = { code: "KeyK", modifiers: ["primary", "shift"] };
        const desktopBinding = binding;
        return shortcuts.register({
          id: "chatrooms.search", label: () => t("searchShortcut"),
          aliases: ["search rooms", "search chatrooms", "quick search", "搜索聊天室"],
          defaults: {
            "desktop:macos": desktopBinding, "desktop:windows": desktopBinding, "desktop:linux": desktopBinding,
            "web:macos": binding, "web:windows": binding,
          },
          regions: ["page", "editable"], modals: [],
          resolve: () => {
            const active = ctx.get?.("layout")?.panelInfo?.getSnapshot?.().activePanelId;
            if (active !== undefined && active !== ROOMS_PANEL_ID) return { status: "pass" };
            return openRoomsSearch ? { status: "handled", run: () => openRoomsSearch?.() } : { status: "pass" };
          },
        });
      }, "dsh-chat: quick search shortcut");
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  }
});
