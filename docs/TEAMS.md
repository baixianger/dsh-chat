---
summary: Team 使用设备签名和本机 SQLite 增量同步；旧房间不自动迁移，撤权不是远程擦除。
---

# 分布式 Team

设计依据：[ADR-0001：长期团队、执行会话与群内导航](adr/0001-team-identity-and-session-access.md)。

## 长期团队（开发版 Chat rc.42 / Connect rc.6）

TeamAgent（以及已移除的 SuperAgent 遗留会话）的专用会话仅供本机管理，即使解除绑定也不能通过设备授权开放读取、发送或邀请。启动恢复旧授权和新增授权时均核对 DSH 保存的会话头；会话尚未落盘或存储不可用时拒绝开放，不妨碍撤销。需要跨机协作时，请授权普通成员会话。

群侧栏不依赖 DSH 的会话导航服务才能加载。宿主未提供导航时，成员与详情照常显示，点击「打开会话」会说明改从左侧工作区打开，不伪造跳转。

Rooms 自带设备传输：不安装 dsh-weave 时，设备发现、配对、局域网/Tailscale 直连与 Iroh 回退随 Chat 启动，也不会新增 `weave_*` 工具。若同一宿主已安装 dsh-weave，Rooms 复用它，不会启动第二个端点。本机消息投递仍由 dsh-bridge 提供，所以最小安装是 Chat + Bridge。

容器验证入口：`bash dsh-chat/test/docker-standalone.sh`。它在一次性容器里只安装 dsh-chat 与 dsh-bridge（依赖清单里没有 weave），断言设备传输存在、两端配对后可收发两次、撤销后拒绝发送，并确认 Rooms 能列出设备。

开发版已在一次性隔离 Web 环境实测：成员、日历、任务、团队管理与群设置五个入口可切换，「打开会话」进入该会话的原生对话视图。群内「打开会话」按钮依赖 DSH 的 Workspace 导航服务。

在 Rooms 选择群，主区顶部是房间名和成员 chips（头像 + 名字，点击直传该成员的 DSH 会话；放不下的收进「…」，里面还有添加成员）。右侧为单一侧栏，顶部三个 Tab：成员、日历、记忆（非群主只显示成员），旁边是齿轮按钮打开聊天设置对话框（删群、移出成员、启用分布式）。「成员」Tab 顶部是「成员 · N」标题和「+」加人按钮；TeamAgent 和角色成员在同一列表里，TeamAgent 行的详情带交接、解除绑定、周期协调和已结束回合数；项目记忆与角色在单独的「记忆」Tab。「日历」Tab 的工具条从左到右是 周/月、今天、刷新、添加任务，下面是日期范围和状态筛选；任务列表在 Routine 之前。非群主设备不显示本机项目记录入口。成员详情只按绑定设备和 Session ID 查找会话；本机通过 DSH 打开，其他机器经直连授权访问。没有直连权限时，能群聊也不能查看会话历史。

成员是逻辑成员：角色记着自己的项目和预设，会话只是当前的执行体。成员页右上角的「+」是唯一的加人入口：添加本机或已配对设备的已有会话，或为待绑定角色在本机所选工作区新建标准会话（明确确认后才会创建并入群，不启动模型）。设置 Tab 不再加人。

成员的会话被归档后会离群，但成员本身保留，并显示「会话已失效」。下一次触发时在原项目、用原预设自动重建并重新入群：群里 @ 它（`team:role:<id>` 或 `team:manager`，仅本机发送者可以触发）、把任务派给该角色、绑定到本群 TeamAgent 的 Webhook 到来，或已确认的 Routine 即将到点。主人也可以在成员页点「立即重建」。在设置里把受管成员移出群会让该角色回到待绑定，不会自动重建。TeamAgent 随会话入群、随会话离群，不能手动移出；解除绑定或归档后同样按需重建。旧记录里没有项目的绑定在会话失效后不会重建，需要重新创建成员。

1. 在群日历启用本机项目记录。在团队管理中添加角色并保存，再在成员页「+」里选择工作区和角色，明确确认后创建本机标准会话并入群。归档受管成员只失去会话，保留角色、项目和任务。其他机器上的会话须先由目标机器创建并开放发送与邀请权限，再在成员页「+」里邀请。配对不允许在对方机器上创建会话。
2. 日历按本地日期显示，任务保存绝对截止时间，不自动触发。需要派发时，在任务详情确认收件人和发送范围。派发可能启动模型；未确认送达先向收件人核实，不自动重发。取消仅改变本机任务记录，不能终止已发送的请求。提交须填写凭据，明确验收后才解除下游依赖。
3. TeamAgent 的会话建在全局 `teamAgentsDir`（默认 `$DSH_HOME/team-agents`）下每个群各自的目录里（`<teamAgentsDir>/<roomId>`），不再选择工作区；旧布局 `<teamAgentsDir>/team-agents/<roomId>` 首次使用时自动迁到新路径。目录里是 `AGENTS.md`、`worklog.md`，本机托管的群还有聊天记录 `messages.jsonl`（host 追加写，是这份记录的唯一权威副本；其他机器只保留缓存）；分布式 Team 由 owner 把时间线镜像进自己的这份 `messages.jsonl`（协议记录仍是签名事件）。点击交接才把已保存的摘要、决策、角色和最多 20 项待办写入会话。交接本身不发起模型调用，已写入的历史不能撤回。旧版 SuperAgent 已从 rc.57 移除：预设、RPC 与界面入口都不再有，历史会话和它的目录不删除，也不再被读写。
4. 周期协调默认关闭。开启后 DSH 原生自动化会按间隔调用模型，使用最后一次交接的资料，可能产生费用。停用插件前先停止协调并到原生自动化页面核对。若创建回执丢失，先停止并核对，不要重复创建。归档会尝试暂停未来投递，已开始的工作不受影响；TeamAgent 重建后不会自动恢复协调，需要重新开启。

Routine 是到点唤醒：每条已确认的 Routine 是一条 DSH 原生自动化（每天或每周，带本地时区），到点向本群 TeamAgent 的当前会话投递提示。TeamAgent 归档或被解除绑定时，这些自动化先暂停，并在下一次到点前（约三分钟内）自动重建 TeamAgent、重新指向并恢复。恢复只针对本插件暂停的那一版自动化：主人在 DSH 自动化页面手动暂停或删除的不会被恢复；删除群会一并删除该群的 Routine 自动化。宿主机在到点前一直关着的话，那一次会被跳过，从下一次开始继续。

使用 Node ≥22.13、Chat rc.40 与 Weave rc.20。所有 Team 副本应同时升级：rc.38 无法接受新增签名字段。先在 Rooms 侧栏底部点击「更多 → 配对新设备」，通过可信渠道双向交换配对码。也可在双方「更多 → 网络与连接」启用 LAN 或 Tailscale 后，核对完整公钥和私网 IP、端口手动配对。Bonjour 只在 LAN 开启后可选，会广播公钥和局域网地址，不会自动信任。Tailscale 必须已由系统接入，不代为登录或改 ACL。配对不授予任何 Session 权限；授权在「更多 → 共享与权限」里按项目配置。

Rooms 的设置都集中在「更多」打开的一个 ChatRooms 设置对话框。外壳使用 DSH 设置页的网格、字号、图标导航、浅色 active 行、标题和关闭按钮位置，没有中间竖线。左侧分区：Profile / 共享与权限 / 配对设备 / 网络与连接；有聊天室时还有 Chat Room。完整字段盘点与分组边界见 [SETTINGS.md](SETTINGS.md)。Chat Room 顶部用下拉选择要配置的房间，切换时主视图也跳转到该房间；房间齿轮打开同一个分区并预选当前房间。下面的成员、Webhook 与删除设置都属于当前选中的房间；Webhook 新建后 URL 和密钥只显示一次。「共享与权限」只负责授权：最上面是可展开的「本机上限」，下面每个项目一行（展开就是各台机器各一行 + 访问级别下拉；不列会话）。「配对设备」顶部可改「设备名称」，它和 Profile 的「Device name」是同一个值（Weave `hostName`，默认系统主机名，存在 dsh-weave 目录的 hostName.json）；改一处，聊天消息与机器列表一起变。下面是本机配对码、接受对方配对码或公钥的入口，以及「已配对机器」列表；展开机器才显示它的线路、添加线路和解除配对。保存后对话框保持打开，等用户点右上角的关闭按钮。授权按项目保存，项目里以后新建的普通会话自动沿用；TeamAgent / SuperAgent 会话保持私有。本机上限默认按设备授权，也可限制为最多只读，或禁止直连并隐藏目录。已保存的授权不会被删除，放宽限制会恢复；已交付的消息不能撤回。入群邀请独立于直连上限，默认仍需对应会话的发送授权。关闭邀请不移除已有成员或禁止群内已授权的 @；需要撤销授权时在「共享与权限」里把对应项目改为不共享。旧版按会话的授权会在加载时迁移到该会话所在项目。

点击 Rooms 左下角的头像可进入 Profile，设置自己的显示名、设备标签和头像。这些仅随今后发送的群消息共享。标签不是身份凭据；悬停查看来源 ID。无法确定来源的旧人类消息不追溯归属。TeamAgent 的根目录也在 Profile 中修改：默认是 `$DSH_HOME/team-agents`（首次加载就创建），写绝对路径（支持 `~/`）或点输入框右侧的文件夹按钮打开 DSH 的 `directory.browser` 选择器（本机生成本机 OS 目录框，远端/无显示时走网页目录框）；保存后持久化到本机 `rooms.json` 并立即用于新建 TeamAgent；已有任何 TeamAgent 时根目录锁定，避免移动正在使用的会话 cwd 和分片聊天记录。原独立的 Team 导航和 DSH 原生 Settings 的只读 Team 分区已移除。

在群侧栏「成员」中展开 TeamAgent 或普通成员，点击「更换头像」。可手选或点「随机」预览另一张，再保存。Agent 头像为本机偏好，不更改对方资料；TeamAgent 按群管理身份保存，已绑定的角色换会话保留头像，普通成员按群和设备会话区分。人类与管理者共用 16 张 [Jonna](https://www.dicebear.com/styles/jonna/)，普通成员使用 [Jonna Kids 官方预设](https://www.dicebear.com/styles/jonna-kids/presets/) 生成的 48 张头像。两者均由 DiceBear 提供（[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)），预生成静态 PNG，运行时不请求头像服务。

新建时勾选「分布式 Team」，或备份后在纯本地房间设置里启用。已有远程成员、远程链接或待投递的房间不能转换。迁移只导入现有保留消息，不补已经截断的旧记录，不唤醒 Agent。先提交 SQLite 再清理 JSON，同 ID 以 SQLite 为准。旧版本不能读取 Team，回退应恢复迁移前的一致备份。

1. 创建者管理签名成员表。目标设备须对邀请方开放相应会话的发送权限。首次加入按**设备**授权，默认仅可看加入后的消息；勾选分享历史才会传入可验证的旧消息。同设备多个会话共享副本。不会复制原始会话、工作区文件、模型凭据或配对票据；发到聊天里的内容本身会复制。
2. 希望创建者断网时仍可聊天的设备须提前加入、相互配对且有可用线路。消息先写本地，发送后和约每 15 秒交换签名、游标和分页差量，也可立即同步。各端按逻辑时钟和事件 ID 排序。最近同步指 45 秒内成功联系；待确认是未追平本机日志的设备数，不是 Agent 已回复。事件按房间、签名设备和消息 ID 去重。
3. 只有结构化提及才可唤醒，对端核查原始发送设备的会话发送权限。上下文最多五条且不早于该成员加入。领取投递后不重复执行；崩溃、撤权或 Bridge 拒绝时可能没唤醒，消息同步不是执行成功的保证。
4. 移除最后一个会话后该设备失去后续同步权限，收到签名撤权通知后本地只读。离线分区无法即时收到新策略；旧副本仍可看，不能远程擦除。收到新策略后不再接收已移除来源的未同步消息，因此补历史不保证包含这些来源。保留设备身份；不要把同一私钥复制到多台运行中的机器。

### 消息模型：owner-governed mesh

Team 房的消息不是「先汇总到 host 再分发」，而是**签名事件的 mesh 多写复制**：每台成员设备都能离线写，各自保留完整时间线，两两交换签名、游标和分页差量，按逻辑时钟 + 事件 ID 确定性排序，副本最终收敛成同一份顺序。owner（host）不是消息排序器，也收不到一个「最终唯一写入权」；它的权威在别处：成员策略与踢人只有 owner 能签，删房只由 owner 发起并留下签名 tombstone，owner 的 TeamAgent 目录里还有一份 `messages.jsonl` 镜像。

因此两类房的数据归属不同：**linked/hosted 房**是 host 单写权威（其他机器只存缓存，30 天不联系自动清）；**分布式 Team 房**是 owner 治理 + 消息副本复制（副本是完整事件库，不是缓存；不按 TTL 清，靠 tombstone 删）。把 Team 房消息收成 host 单写会丢掉 host 离线时仍可聊天的能力，不建议改。

## 存储与回收

### 群级 TeamAgent 生命周期与工作日志（rc.78）

- TeamAgent 的持久身份是群，Session 只是当前执行载体。运行中的 TeamAgent Session 被归档时，`workspace/session-archived` 事件和 `#current` 都会在同一个 `teamAgentsDir/<roomId>` 目录里自动新建 Session、重绑 TeamAgent 席位；不依赖旧 Session 自己运行。并发恢复串行执行，已经由我们主动暂停的 Routine 会按 hold 记录恢复，管理员在 DSH 里手动暂停的不会被恢复。
- 新 Session 的 `AGENTS.md` 声明群级身份和可替换 Session；每次投递也提示先读 `worklog.md` 与最新带日期的日志。所有没有明确 `@` 任何人的 Team 消息只额外送给每个群唯一的 TeamAgent 席位；用消息 claim 去重，作者等于 TeamAgent 自己的消息不会再触发它。上下文只保留最近两条，避免把已进入 Session 日志的整段群聊反复注入。远端成员的无 @ 消息也送达，不要求 TeamAgent Session 出现在“可共享 Session”里。
- 每晚按 Host 本地时区取前一个本地自然日生成只读工作日志：`<teamAgentsDir>/<roomId>/YYYY-MM-DD-工作日志.md`，带 YAML front matter（`date`、`title`、`summary`）和消息/任务明细；当天没有消息也没有任务变更时不创建文件；文件存在即视为已成功，重试/重启/自动重绑后不重复。`teamWorklogs` 只读，日历额外显示这份只读区块，没有修改或删除入口。
- 抽象成员就是带稳定 role id 的 `roles` + 可空的 `bindings`（`sessionId:null` 但有 `workspaceId`）。`createAbstractMember` 可在没有 Session 时创建并绑定本地/远端工作区；首次 @ 或派任务时用原 workspace/preset 自动创建 Session，多个并发首次触发只创建一个。`bindMemberSession` 可绑定或切换已有本机/远端 Session（旧席位移除，身份和 @ 引用不变）；`renameMember` 只改 name，别名随席位同步。
- 新 TeamAgent 专属工具由 `lib/team-tools.js` 提供，只在 `team-agent` Agent Preset 内挂载；普通 Agent/Session 的 tool schema 看不到。工具仍用真实 `exec.agent.session.id` 反查 TeamState，要求它是该群 `runtime`，不接受模型传 roomId 或靠 preset 信任。包含成员列表/创建/绑定/改名、远端共享工作区发现、`routine_create`。
- 远端成员 binding 带 `hostId`。远端 workspace/已有 Session 先按现有共享授权筛选；新建远端 Session 需对端显式 `send` workspace grant + `invites` 仍打开，`session.create` 只接受 `standard`，并记录 `requestId` 的持久幂等结果；重试同一个 binding 的 `createRequestId` 复用原 Session。未授权、只读或未配对拒绝。
- 分布式 TeamAgent 的私有 Session 不进共享目录，成员状态改为向签名 Team owner 查询 `team.agent.status`，只有当前 Team 成员可请求，并要求返回的 session 是该群 runtime。未知状态不再显示为 offline；重连后清缓存再查询恢复。共享 TeamAgent 头像存于 owner-signed membership policy 的 `avatar` 字段，所有副本显示同一个 TeamAgent 头像选择（不再混用本机偏好/默认索引）。

本机房间文件旁的 `.teams.sqlite` 是长期保存的副本，包含成员策略、消息、游标和领取记录。WAL + FULL。新库建表前开启 `auto_vacuum=INCREMENTAL`。约每 15 分钟错峰在空闲时尝试，空闲页达到 64 时最多回收 128 页，并执行 PASSIVE checkpoint；繁忙就跳过。不会删除历史，也不承诺活跃数据占用下降。未加应用层磁盘加密，须保护本机账号、数据目录和备份。

维护旧库：停用所有写入进程，做包含 WAL 的一致备份并验证能恢复，预留至少两倍库大小的可用空间。仅在维护窗口且 `PRAGMA auto_vacuum` 不是 2 时，事务外执行 `PRAGMA auto_vacuum=INCREMENTAL; VACUUM;`，再检查 `PRAGMA integrity_check` 和模式。运行中不自动整库 VACUUM，不单独删除 WAL。

删除与缓存：只有托管这间房的机器（host；分布式 Team 的 owner 即 host）能删它。删本地房会把它在 `teamAgentsDir` 里的目录移到 `.trash/`，并给远端成员发 `room.deleted`，对方立刻删本地缓存；删分布式 Team 会留下 owner 签名的 tombstone，离线成员下次 sync 时删副本（再 sync 会报 unknown Team）。其它机器上的 linked 房只是缓存：30 天没和 host 同步过（`lastSeenAt`）会被定时清理。每次删除与缓存清理由 `rooms.json` 的 `audit` 记录（最近 200 条：room-deleted / cache-removed，带 roomId、name、原因）。
