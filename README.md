# 鹰角网络终末地 UID 自动查询 (Hypergryph Endfield UID Checker)

本项目包含一个 Tampermonkey (油猴) 脚本，用于在鹰角网络用户中心自动查询《明日方舟：终末地》的预分配 UID。

## 📅 背景与原理

该功能的实现基于 NGA 论坛用户的一个发现。鹰角网络的用户中心接口 `binding_list` 中，已经包含了《明日方舟：终末地》（appCode: `endfield`）的绑定信息。即便游戏尚未正式公测，部分账号的 UID 似乎已经预先分配并写入了数据库。

**原理简述：**
1.  用户登录 [鹰角网络用户中心](https://user.hypergryph.com/bindCharacters)。
2.  网页会向 `https://binding-api-account-prod.hypergryph.com/account/binding/v1/binding_list` 发起请求，获取账号绑定列表。
3.  该请求的响应数据中，包含了 `endfield` 字段，其中可能包含预分配的 UID。
4.  本脚本自动拦截该请求，解析响应数据，并提取显示 UID。

## 🔗 出处与致谢

该漏洞/特性最早由 NGA 玩家社区用户发现并分享。

*   **原帖标题**：[闲聊杂谈] 鹰角似乎已经开始预创建角色，官方用户中心的账号绑定请求里出现终末地字段
*   **原帖链接**：[https://bbs.nga.cn/read.php?tid=46021821p3](https://bbs.nga.cn/read.php?tid=46021821p3)

## 🚀 使用方法

1.  安装浏览器扩展 **Tampermonkey**。
2.  新建脚本，复制 `Hypergryph_Endfield_UID.user.js` 的内容并保存。
3.  访问 [https://user.hypergryph.com/bindCharacters](https://user.hypergryph.com/bindCharacters) 并登录。
4.  脚本将自动运行，并在检测到 UID 时弹出提示。

## ⚠️ 免责声明

本脚本仅供学习交流使用，请勿用于任何商业用途或恶意行为。脚本仅读取公开接口返回的数据，不进行任何修改操作。
