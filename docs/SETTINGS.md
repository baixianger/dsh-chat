---
summary: ChatRooms 设置审计结论：Profile 管本机身份与目录，共享与权限只管授权，配对管信任与机器，网络管本机线路，Chat Room 管房间；设置壳复刻 DSH，去掉竖线和重复 Team 入口。
---

# ChatRooms 设置的组织与组合

2026-12-18 · 审计结论与实现约定

## 问题

- 设置壳用了 212px 的导航列，但加了 DSH 设置里没有的中间竖线；导航是纯文字、整行品牌色选中，标题又放在右侧内容头里，和 DSH 的浅色选中行、16px 图标、标题在左上角／只保留关闭按钮的 header 不是一套东西。
- 「共享与权限」同时放了授权和机器设置：本机上限、项目按机器授权是对的，但下面「设备」展开后是本机信任、线路、解除配对。用户想调整或解除某台配对机器，会去「配对」，却找不到它。
- 同一份 Team 信息有三个入口：聊天室设置导航的「团队」、更多菜单的「Team」、DSH 原生设置页的「Team」。而且只展示根目录和派生目录，没有可保存的根目录输入，知道想改也改不了。

## 现在的分组

| 分区 | 只负责 | 不放什么 |
| --- | --- | --- |
| Profile | 显示名、设备名称、头像，以及 TeamAgent 根目录 | 授权、网络 |
| Sharing & permissions | 本机直连上限／邀请开关；每个项目对每台已配对机器的访问级别 | 机器信任、路由、解除配对 |
| Pair device | 设备名称、本机配对码、接受对方配对码或公钥；已配对机器列表（展开看地址线路、添加线路、解除配对） | 项目授权 |
| Network & connections | 本机监听线路、Iroh／中继状态、保存本机线路 | 对方机器的路由 |
| Chat Room | 下拉选择要配置的聊天室；成员、Webhook、启用 Team、删除该室 | 本机身份、通用目录 |

「配对」里的机器列表现在与「共享与权限」完全分开：共享只引用 `devices` 渲染每项目的访问下拉；机器本身的名称、线路与解除配对只在「配对设备」展开。Room Team 成员仍在 Chat Room 里管理；TeamAgent 根目录只在 Profile。

「Chat Room」是同一份设置的复用入口：只要存在聊天室，这个分区就出现（不以当前是否选中房间为条件）。分区顶部的房间下拉列出所有聊天室，切换时同时把 Rooms 主视图导航到该房间，并让下方的成员、Webhook、Team 与删除设置立即显示该房间。房间里的齿轮也打开同一分区，自动选中当前房间，关闭对话框后回到刚才的房间。房间删除后如果已无聊天室，分区自动回到 Profile，不留下空白内容。

## 空状态审计

- 无聊天室：侧栏不再写「还没有聊天室」，因为 New room 按钮已经在同一栏；右侧不再在左上角放一句「No rooms yet.」，改成居中的欢迎场景（7 张错落倾斜的真人头像、标题、说明，以及一个可直接输入房间名并提交的输入框），提交仍走同一个 `createRoom`，默认创建普通本地房间。
- 无已配对设备：不显示「尚未配对设备」的死文案，改为一个直接的 `Pair device` 行操作；加载中才显示短暂的状态。
- 已配对但对方没有共享会话（或离线）：不再渲染可展开后只有一句「没有」的死路 disclosure，改成只读状态行 + StateDot，状态保留在 aria-label/title 里。
- 保留的错误态（host offline、missing、读取失败）是解释为什么当前目标打不开，不当成普通空状态删除。

## TeamAgent 根目录

- 默认根目录是 `$DSH_HOME/team-agents`（未指定 `DSH_HOME` 时为 `~/.dsh/team-agents`）。第一次加载 ChatRooms 就创建该目录（0700），安装后即可直接创建 TeamAgent，不需要先手填路径；Profile → TeamAgent directory 可改到别的绝对路径，保存时会创建新目录；已有任何 TeamAgent 后根目录锁定。
- 字段为 `teamAgentsDir`，配置默认值不变，可在 Chatrooms Settings → Profile → TeamAgent directory 修改。
- 保存接受绝对路径和 `~/` 展开；相对路径、空值和文件系统根目录被拒绝。
- 覆盖值写入现有 `rooms.json` 的 `teamAgentsDir`，重启后仍是有效值；内存里的 `DshChatService.agentsRoot` 和 `TeamState` 同时读取新值，新 TeamAgent 的会话 cwd 与 transcript 随新根目录。
- **存在任何 TeamAgent 时锁定根目录**（已有记录即使运行中也会在 Team settings 列出）。已有会话的 cwd 和权威 `messages.jsonl` 按旧根目录硬编码在会话/磁盘上，运行中移动目录会割裂历史，所以不允许，不伪装成成功。要先换目录，需要先完成已有 Team 的删除/归档再进行。
- 原先 DSH 原生设置页的只读 `Team` 分区和 ChatRooms 的 Team 导航、更多菜单入口已经移除；不会出现两个地方一份只读信息。

## 目录选择按钮（复用 DSH Directory Flow）

- TeamAgent 根目录输入框内的文件夹图标（`aria-label` = Choose directory）调用 DSH 的共享 Factory `directory.browser`，与「Add workspace」用的是同一个目录选择流程；不自己实现文件浏览器，也不直接调用只在 native 后端可用的 `uiWorkspace.pickDirectory()`。
- DSH 的 `dsh-host-directory-picker-auto` 在 Host 启动时决定宿主形态：本机可用的显示会话走 `native`（操作系统目录对话框；macOS 是 NSOpenPanel）；远端发布、SSH 启动或无显示器走 `browse`（Web 的 Select Workspace Directory 对话框，经 Host 的 `listDirectory/createDirectory` 读真实文件系统）。这个选择是 host 级，不是每个浏览器单独判断——与 Workspace 添加完全一致。
- ChatRooms 的设置本身是一个原生顶层 `<dialog>.showModal()`，而 DSH 的目录选择器是普通 modal 层。因此在目录选择器打开时，设置会暂时 `dialog.close()`（React state 和表单内容保留、组件不卸载），选择完成、取消或报错后再 `showModal()` 回来；否则文件夹对话框会被压在顶层层下面看不到。
- 选中目录只回填 Root directory 输入框并把 Save 激活，不直接保存；取消保留原路径，chooser 报错显示在字段下方。根目录锁定后输入框、目录按钮和 Save 都禁用。

## DSH 设置外壳约定

- 824px × min(800px, viewport) 的 dialog，圆角 panel、`bg-layer-2`、prominent 阴影。网格为 `title header / nav body`，左列 212px。
- 左上标题 16px/500，右上仅关闭按钮（28px，14px 图标）。内容的分区标题是独立的 18px/500。
- 导航项高 40px、14px/400、16px 图标、8px 间距；当前项用 `--dsw-specific-sidebar-nav-item-active`，不反白、不用品牌色填充整行；没有分隔线。
- 内容区 24px 内边距，分组间距 28px，组标题 13px/500，卡片使用 DSH 设置卡片 token（圆角 xl、0.5px 描边）；行 gap 8px、上下 16px、0.5px 分隔线，文字列 gap 4px + 右留白 48px，标题 14px/22px、说明 12px/18px。控件统一 36px 高、`--dsw-alias-bg-module-platform` 灰底、无边框、radius-md；不再沿用旧表单的整宽白框。
- 截图对照证据：DSH 原生 `internal/evidence/ui-audit-dsh-settings.png` 与 ChatRooms `internal/evidence/ui-audit-local-profile-v2.png`、`ui-audit-local-pair-v2.png`，实测 824×800、212px 左列、28px 圆角、559px 卡片宽度及行盒模型均以安装版 0.3.0-rc.1 为准。

## 设置字段盘点

- **设备名称只有一个值**：Weave `hostName`（保存在 Weave 的 `hostName.json`）是规范来源。Profile 的「Device name」、Pair device 的「Device name」、机器列表、配对握手，以及新聊天消息的 `human.deviceName` 都读它；两个输入框也都写它。`humanProfile` 响应仍带 `deviceName` 以兼容现有消息格式，但它由实时 `hostName` 派生，`setHumanProfile` 会先把改动交给 `weave.setHostName`。`rooms.json` 的 `humanProfile` 仍保留 `deviceName` 兼容镜像并同步写回，但只在没有 Weave 时用作回退，不再决定显示名称。
- **旧数据合并**：如果 `hostName.json` 已存在（或 config 显式给了 `hostName`），它优先并回填旧 Profile 的 `deviceName`；否则旧 Profile 中用户自定义的设备名（不是 `deviceId` 前缀 fallback）会写进 Weave `hostName`。这样当前生产里 `deviceName: mac-air` 的旧状态升级后，机器列表也会显示 `mac-air`。已存储的历史消息快照不会改写，只有新消息跟随当前名称。
- `teamAgentsDir`：TeamAgent 记忆目录根，保存在 `rooms.json` 覆盖值；默认仍来自插件 Config。
- 项目和设备的授权：`workspaceGrants`，只在共享与权限里编辑。
- 本机路由：Network；单台机器的增量线路：Pair 中对应机器展开。两者共享路由接口，但作用域不同。
- 房间成员、TeamAgent 绑定、Webhook 与删除：Chat Room。
- 搜索入口与快捷键行为：见 [SEARCH.md](SEARCH.md)。

## 保存与 Copy 交互（rc.76）

- 需要明确确认的文本/资料表单保留 Save：Profile（头像、显示名、设备名）、Pair device 的 Device name、Profile 的 TeamAgent 目录。没有改动时 Save 禁用；改完后可点，提交中按钮保持原位并禁用；成功后**同一个按钮**从「保存」变成「已保存」，再次改内容立即变回「保存」并可再次提交。取消了以前的独立 `Saved` 状态行，卡片不会因成功文案出现或消失而变高变矮。
- 单选/复选、私网线路开关这些点一下即生效的控件仍然自动保存，不再配 Save/Cancel。它们的 `Saving/Saved` 状态放在始终存在的固定高度状态位，不改变卡片高度。
- Pair device 的本机配对码 Copy 仍是输入框右上角的 28px 复制图标；点击后图标原地变为对勾，`aria-label/title` 变为 Copied。
- 房间成员页里的头像编辑还保留显式 Save，因为它在编辑草稿头像而不是全局设置字段。
