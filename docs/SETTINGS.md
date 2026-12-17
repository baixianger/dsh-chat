---
summary: ChatRooms 设置审计结论：Profile 管本机身份与目录，共享与权限只管授权，配对管信任与机器，网络管本机线路，此群管房间；设置壳复刻 DSH，去掉竖线和重复 Team 入口。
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
| Profile | 显示名、消息里的设备标签、头像，以及 TeamAgent 根目录 | 授权、网络 |
| Sharing & permissions | 本机直连上限／邀请开关；每个项目对每台已配对机器的访问级别 | 机器信任、路由、解除配对 |
| Pair device | 本机名称、本机配对码、接受对方配对码或公钥；已配对机器列表（展开看地址线路、添加线路、解除配对） | 项目授权 |
| Network & connections | 本机监听线路、Iroh／中继状态、保存本机线路 | 对方机器的路由 |
| Room settings | 此群成员、Webhook、启用 Team、删除本群 | 本机身份、通用目录 |

「配对」里的机器列表现在与「共享与权限」完全分开：共享只引用 `devices` 渲染每项目的访问下拉；机器本身的名称、线路与解除配对只在「配对设备」展开。Room Team 成员仍在「此群」管理；TeamAgent 根目录只在 Profile。

## TeamAgent 根目录

- 字段为 `teamAgentsDir`，配置默认值不变，可在 Chatrooms Settings → Profile → TeamAgent directory 修改。
- 保存接受绝对路径和 `~/` 展开；相对路径、空值和文件系统根目录被拒绝。
- 覆盖值写入现有 `rooms.json` 的 `teamAgentsDir`，重启后仍是有效值；内存里的 `DshChatService.agentsRoot` 和 `TeamState` 同时读取新值，新 TeamAgent 的会话 cwd 与 transcript 随新根目录。
- **存在任何 TeamAgent 时锁定根目录**（已有记录即使运行中也会在 Team settings 列出）。已有会话的 cwd 和权威 `messages.jsonl` 按旧根目录硬编码在会话/磁盘上，运行中移动目录会割裂历史，所以不允许，不伪装成成功。要先换目录，需要先完成已有 Team 的删除/归档再进行。
- 原先 DSH 原生设置页的只读 `Team` 分区和 ChatRooms 的 Team 导航、更多菜单入口已经移除；不会出现两个地方一份只读信息。

## DSH 设置外壳约定

- 824px × min(800px, viewport) 的 dialog，圆角 panel、`bg-layer-2`、prominent 阴影。网格为 `title header / nav body`，左列 212px。
- 左上标题 16px/500，右上仅关闭按钮（28px，14px 图标）。内容的分区标题是独立的 18px/500。
- 导航项高 40px、14px/400、16px 图标、8px 间距；当前项用 `--dsw-specific-sidebar-nav-item-active`，不反白、不用品牌色填充整行；没有分隔线。
- 内容区 24px 内边距，分组间距 28px，组标题 13px/500，卡片使用 DSH 设置卡片 token（圆角 xl、0.5px 描边）；行 16px 上下内距、0.5px 分隔线，说明文字 12px/18px。

## 设置字段盘点

- `humanProfile`（头像、`name`、`deviceName`）：本机在之后发送的群消息里显示的资料，保存在 `rooms.json`；不参与授权。
- Weave `hostName`：配对设备看到的本机名称，保存在 Weave 的 `hostName.json`；与上者的「消息里的设备标签」分开，不跨用途复制。
- `teamAgentsDir`：TeamAgent 记忆目录根，保存在 `rooms.json` 覆盖值；默认仍来自插件 Config。
- 项目和设备的授权：`workspaceGrants`，只在共享与权限里编辑。
- 本机路由：Network；单台机器的增量线路：Pair 中对应机器展开。两者共享路由接口，但作用域不同。
- 房间成员、TeamAgent 绑定、Webhook 与删除：此群（Room settings）。
