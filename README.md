# The Last Winding · 钟塔的最后一拍

一套完整的困难回合制 RPG 开发题。为钟楼剧院设计三幕战斗，玩家每回合要在出手顺序、保护同伴、积攒节拍和打断敌人之间做选择。游戏界面为英文，使用鼠标或键盘。

**作为开发题使用时先发 starter/。** [自拟委托](starter/01_原始需求.md)、角色、技能、三幕分组和舞台 SVG 构成独立输入。该目录内的映射表列出 R1–R12。可再提供 vendor/ 内的官方运行文件和许可。根目录 index.html、style.css、favicon.svg 和 src/ 组成参考成品。tests/、[验收路线](ACCEPTANCE.md) 和 [现场记录](EDGE.md) 含参考答案。

## 打开参考游戏

已使用 Windows、Node.js 24.18.0 和支持 WebGL 的桌面 Edge。需要 Node.js 20 或更新版。将完整目录解压到本机，进入含 serve.mjs 的目录。

```powershell
node serve.mjs 4173
```

打开 `http://127.0.0.1:4173/`，检查幕帘后方已出现钟表，再点 **Take the Stage**。服务器只在本机提供固定的网页文件。若端口占用，可改用 4174 并替换地址的端口。结束时在终端按 Ctrl+C。无需安装 npm 包或登录。浏览器会加载同目录的 PlayCanvas 2.25.0。

## 操作

- 在 Initiative 里点击姓名右边的箭头排队。第一次出手后，队列锁定到这一轮结束。
- 点击技能或按数字 1、2、3。单体技能要再选高亮目标，Tab 换目标，Enter 确认，Escape 放弃瞄准。全体技能直接生效。
- 看右侧敌人预告。Counterweight、Pinion Mark 和 Tripline 各积攒一点 Beat，上限三点。Cut the Measure 花一点取消敌人的意图，House Refrain 花一点给全队治疗和护盾。
- Reset 重新开局。结局按钮 Wind Back the House 也能重开。

## 复验

```powershell
node starter/check-start.mjs --compare-current
node --check src/main.mjs
node --check src/game-core.mjs
node tests/verify.mjs
node tests/server-smoke.mjs
```

第一条逐项比较起始素材和成品数据。在独立的 starter/ 中用 `node check-start.mjs` 只检查素材。战斗验收检查了三个引擎文件的 SHA-256、行动锁定、胜败、原目标优先与 HP+guard 倒地替补，并检查单体和 Chorus/Hound/Regent 群攻的 Tripline 弱化、蓄势保留及打断保留。最后一条临时开启本机服务，检查可访问文件和响应类型后关停。各命令成功时退出码均为零。

[来源与许可](SOURCE-AND-LICENSE.md) 区分原创工作与 PlayCanvas。 [迭代记录](ITERATION-NOTES.md) 保留设计修改及实测发现。

