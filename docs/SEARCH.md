---
summary: Rooms 搜索改为标题行图标与原生快捷键注册的快速搜索浮层；DSH 原生 session.search 已占 ⌘K，因此 ChatRooms 自己用 ⌘⇧K，并在设置允许范围内避免任何默认键冲突。
---

# ChatRooms 快速搜索

2026-12-18

常驻搜索输入框已经移除。Rooms 标题行右侧的放大镜按钮（`aria-label` 仍是 “Search rooms, devices or sessions”）打开 `<dialog class="dshChatSearchDialog">`；输入框自动聚焦，结果按 Rooms / Sessions 分组。

## 输入与操作

- 匹配聊天室名，或已配对设备名、工作区名、会话标题与会话 id；最多显示 30 条。
- `↑` / `↓` 移动高亮，`Enter` 选项（房间会切换主视图；远程会话直接打开），`Escape` 在任何焦点（包括 type=search 输入框）都关闭，也可点遮罩关闭。
- 空查询只显示引导句子；无结果时显示 “No matches.” 状态，不保留空框或假的选项。
- 打开时通过 `showModal()` 进入浏览器 top layer；关闭后浏览器恢复打开前的焦点。按钮带 `aria-haspopup="dialog"` 与来自 DSH 快捷键 catalog 的 `aria-keyshortcuts`。

## 快捷键与 DSH 接口

实现只用 DSH 提供的公开客户端机制：

- `ctx.shortcuts.register` 注册 `chatrooms.search`（`regions: ['page', 'editable']`，`modals: []`）。没有自定义全局 keydown 监听、没有读取另一个插件 DOM。
- 显示键帽来自 `ctx.shortcuts.catalog`，未硬编码成某个平台的符号。
- 用原生 `<dialog>` 作为浮层，与现有 ChatRooms 设置 dialog 的 token/圆角体系一致；不是 DSH 内置的 command-palette 组件，因为 DSH 0.3.0-rc.1 没有这样的公共组件/扩展点。

**⌘K 被 DSH 原生占用**：`dsh-client-ui-workspace` 的 `session.search` 默认在 Desktop 使用 `Mod+K`，在 Web 使用 `Mod+Alt+K`；而 DSH 的 Web 快捷键校验只接受 `Mod+Alt+…`、`Mod+Shift+…` 等允许的组合，直接注册 `Mod+K` 会被拒绝并导致整个 dsh-chat 客户端无法激活（已用实际页面验证）。因此 ChatRooms 用无冲突的 `Mod+Shift+K`：macOS 显示 `⇧ ⌘ K`，Windows 显示 `Ctrl+Shift+K`，Linux Desktop 同样有默认；Linux Web 因 DSH 白名单只允许有限的默认组合而保持未绑定，用户仍可用按钮或 DSH 快捷键编辑器绑定自己的组合。原生 `session.search` 的 ⌘K 不被改动。
