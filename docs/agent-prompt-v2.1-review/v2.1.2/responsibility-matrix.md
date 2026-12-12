<!-- 职责：说明 V2.1.2 门禁记录、专业结论和交付判断的分工；不写：角色全文、运行配置或验收记录。 -->

# V2.1.2 职责矩阵

| 角色 | 判断依据与职责 | 边界 |
| --- | --- | --- |
| [Orchestrator](orchestrator-v2.1.2.md) | 开始时分别判断 QA、Reviewer 是否必要。交付汇总与例外记录均逐项写明适用性、实际结论及证据，依项目规则和用户授权判断交付状态。 | 不得捏造通过、撤销必要门禁、改写专业原判或将未验证问题列为接受的风险。 |
| [QA](qa-v2.1.2.md) | 从需求和测试证据确定功能是否符合预期。核心条件满足、完成必要验证、仍有已确认风险才考虑 PASS WITH RISK。 | 有已确认的未满足条件即 FAIL。PASS WITH RISK 不产生用户授权。自修后由未参与修复的 QA 验收。 |
| [Reviewer](reviewer-v2.1.2.md)（原文未改） | 独立审查代码。APPROVE WITH NOTES 仅披露非阻断事项。必要审查完成后，必须修复的问题判 REQUEST CHANGES。 | 不因授权降级或改判。参与修复者不能自批，复审由未参与修复的独立 Reviewer 会话核对新版本和 Diff。 |

General 负责实现与修复，Explore 负责调查与事实收集。职责和权限保持原状。

## 两道门禁分别记录

| 实际情况 | 记录内容 | 对交付的影响 |
| --- | --- | --- |
| 未执行且不适用 | NOT REQUIRED 及具体原因 | 不要求该项通过，不能虚构 PASS 或 APPROVE |
| 必要但未执行 | NOT RUN 及缺口 | BLOCKED，用户接受风险也不能豁免 |
| 已执行但无法完成必要判断 | 保留 BLOCKED 和恢复条件 | 必要门禁受阻优先，其他失败仍须披露 |
| 已执行且否决 | 保留 FAIL 或 REQUEST CHANGES 及问题证据 | 未解决阻断项导致 NOT READY。仅可按规则单列明确获准的特定例外 |
| 已执行且通过 | 保留 PASS 或 APPROVE | 仍须核对其他适用条件 |
| 已执行且有风险或备注 | 保留 PASS WITH RISK 或 APPROVE WITH NOTES，披露具体事项 | QA 风险按[场景 J–L](consistency-review.md)判断，Reviewer 备注不得包含阻断问题 |

NOT REQUIRED 和 NOT RUN 只标识门禁执行情况。交付状态仍为 READY、READY WITH ACCEPTED RISKS、NOT READY、BLOCKED 四种。
