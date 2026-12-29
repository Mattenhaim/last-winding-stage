# 验收说明与固定操作序列

逐项核对 [R1–R12 与六项评分表](starter/02_验收映射.md)。对应材料在 [原始需求](starter/01_原始需求.md)、[启动与检查](README.md) 和 [实测记录](EDGE.md)。满分 100，至少 75 且无阻塞才通过。无法显示三维舞台、不能用正常输入操作、不能走通固定胜利路线，任何一项均为阻塞。

1. 独立检查 starter/ 及场景布局，再用 README 列出的五条命令检查打包后的一致性。Node 测试和浏览器试玩分别记录。
2. 打开新局，看首幕队员血量、三个敌方预告以及 Beat。试用 Escape 取消和 Tab 切目标。调 Rill 到首位后开始行动，观察本轮队列已锁定。
3. 按下表完成胜利。每行的动作顺序固定，击败最后一个敌人就直接换幕。终幕第六轮首领应由 6 点降到 0。结局显示 The last note returned.
4. 重新开始，保持 Nera、Rill、Otti 的初始顺序，重复使用各自第一招，每次都选排在最前的存活敌人。第三幕第三轮应出现 The cue was lost. 再次重开并核对满生命和初始节拍。
5. 记录实际画面、操作和分数。测试脚本中的无打断反例只用来核对首领群体攻击，三名未加盾的角色各应实际损失 20 点。

First move Rill to the top of Initiative. In every step, the first named actor is active. Select the listed cue, then the listed target. This route is encoded in `tests/verify.mjs` and has been replayed successfully in the deterministic combat module. Use the same operations for a browser replay.

| Act / round | Cue order and targets | Purpose |
| --- | --- | --- |
| I / 1 | Rill **Pinion Mark** Ash Chorus → Nera **Counterweight** Ash Chorus → Otti **Cut the Measure** Gilt Usher | Remove the small sweeper and cancel a thrust. |
| I / 2 | Rill **Tripline** Spring Skater → Nera **Counterweight** Gilt Usher → Otti **Copper Note** Gilt Usher | Weaken the Skater’s hit, then finish the Usher. |
| I / 3 | Rill **Pinion Mark** Spring Skater → Nera **Counterweight** Spring Skater | Finish the first act before its next cue. |
| II / 1 | Rill **Pinion Mark** Needle Usher → Nera **Counterweight** Needle Usher → Otti **Copper Note** Needle Usher | Remove the single-target threat while the Hound winds up. |
| II / 2 | Rill **Pinion Mark** Bellows Hound → Nera **Counterweight** Bellows Hound → Otti **Cut the Measure** Bellows Hound | Deal the marked burst and interrupt the armed sweep. |
| III / 1 | Rill **Pinion Mark** Left Main-Spring → Nera **Counterweight** Left Main-Spring → Otti **Cut the Measure** Clock Regent | Remove one spring and cancel the Regent’s first cue. |
| III / 2 | Rill **Pinion Mark** Right Main-Spring → Nera **Counterweight** Right Main-Spring → Otti **House Refrain** | Remove the other spring, then heal/guard for the boss phase. |
| III / 3 | Rill **Pinion Mark** Clock Regent → Nera **Counterweight** Clock Regent → Otti **Cut the Measure** Clock Regent | Interrupt the public 20-damage sweep. |
| III / 4 | Repeat Mark → Counterweight → Cut the Measure on the Regent | Prevent the scepter cue and keep Beat flowing. |
| III / 5 | Repeat Mark → Counterweight → Cut the Measure on the Regent | Continue the interrupt cycle. |
| III / 6 | Rill **Pinion Mark** Clock Regent | The mark’s 11 damage ends the encounter before the Regent acts. |

## 目标锁定与 Tripline 边界

每轮开始时，单体敌方意图锁定当时公开的目标；该目标仍存活时，后续治疗或护盾变化不会改换目标。若它在敌人出手前倒下，剩余单体意图改打当时 **HP + guard 最低** 的存活队员；相同总值按队伍固定顺序。Tripline 令该敌人的下一次**实际攻击事件**减 8 并只消耗一次：单体攻击减该次命中的伤害；群攻（Ash Chorus、Bellows Hound 的 DROP、Clock Regent 的 BELL）对每名存活队员都按减后伤害结算。WIND 蓄势和被 Cut the Measure 打断的回合不算实际攻击，故不会消耗弱化；Hound 下次未被打断的 DROP 才消耗。

`node tests/verify.mjs` 覆盖锁定目标、倒地目标替补、单体弱化、Chorus/Hound/Regent 群攻弱化，以及 WIND 和被打断后的保留状态。
