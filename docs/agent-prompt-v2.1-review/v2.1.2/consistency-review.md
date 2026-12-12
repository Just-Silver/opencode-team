<!-- 职责：记录 V2.1.2 的 A–N 场景静态推演及边界自查；不写：运行日志、后续独立验收结论。 -->

# V2.1.2 交叉一致性自查

依据本次要求复核 A–G，新增 H–N。O、Q、R 分别对应 [Orchestrator](orchestrator-v2.1.2.md)、[QA](qa-v2.1.2.md)、[Reviewer](reviewer-v2.1.2.md)，行号包含 Frontmatter。除场景明确指出的差异，假定其他适用条件满足、审查版本一致。PASS 表示文字规则与预期相符，不表示场景中的任务都可交付。未运行真实模型会话。

## A–G　既有规则回归

| 场景 | 预期 | 实际规则与推演 | 结果 |
| --- | --- | --- | --- |
| A　用户接受已验证的 Medium 风险 | 只记录获准风险，保留原判 | O 59–61、71。确认风险已披露、验证完成、政策允许，记录两道门禁实况、影响、理由、授权证据和剩余风险。无其他阻断才可 READY WITH ACCEPTED RISKS。 | PASS |
| B　用户希望接受 BLOCKED | 不能解除阻塞 | O 61、69，Q 45，R 63。必要门禁仍为 BLOCKED，授权不产生通过结论。 | PASS |
| C　必要测试未做，用户愿意接受 | 不得包装为已接受风险 | O 61、69，Q 33、45、51。未完成必要验证不能报 PASS WITH RISK。缺少必要验收结论时为 BLOCKED。 | PASS |
| D　用户改变原始需求 | 更新基线并重判 | O 65，Q 45，R 63。按新需求和验收基线复验、复审受影响部分，历史 FAIL 不变。 | PASS |
| E　Reviewer 参与修复 | 不得自我批准 | O 46，R 27、57。分开记录发现和修复，原会话不得给自己的修改出具任一批准结论。 | PASS |
| F　已安排独立复审 | 在修复后版本上重新审查 | O 46、55–57，R 55–57。未参与修复的 Reviewer 会话检查实际代码和 Diff，绑定修复后快照另记结论。 | PASS |
| G　无法安排独立复审 | 明示尚未独立审查 | O 46，R 57。保留原发现并报 BLOCKED，不以修复者自测或 QA 结果替代。 | PASS |

## H–N　门禁适用性和风险判定

| 场景 | 预期 | 实际规则与推演 | 结果 |
| --- | --- | --- | --- |
| H　QA 不必要且未启用，Reviewer APPROVE | READY，不虚构 QA PASS | O 32、59、72。确认 QA 非用户或政策要求且风险评估无需启用，写明 NOT REQUIRED 和理由。Reviewer 保留 APPROVE，仅核对适用条件。 | PASS |
| I　QA 必要但未执行，Reviewer APPROVE | BLOCKED | O 59、69。QA 记为 NOT RUN，不能改作 NOT REQUIRED。Reviewer 通过不补足必要验收。 | PASS |
| J　PASS WITH RISK，规则允许免批 | READY，保留并披露风险 | Q 51，O 63、72。必要验收条件均满足、验证完成、已确认风险充分披露且不阻断，项目允许免批且符合强制政策。保留原判并说明依据。 | PASS |
| K　PASS WITH RISK，需批未批 | NOT READY | O 63、70。范围、影响或发布接受条件需用户决定时，说明风险并请求决策。未明确批准前不得假定同意。 | PASS |
| L　PASS WITH RISK，已明确获批 | READY WITH ACCEPTED RISKS | O 59–63、71。确认许可及授权证据，只单列获准风险。其余条件满足时保留原始 QA 结论和 Reviewer 实况，交付状态单列。 | PASS |
| M　QA 确认存在未满足条件 | FAIL | Q 47–51。FAIL 优先，哪怕核心路径成功也不能用 PASS WITH RISK 掩盖其他未满足条件。无有效例外时为 NOT READY。 | PASS |
| N　Reviewer 发现 High 问题 | REQUEST CHANGES | R 44、63、67–69。High 必须阻断正常交付，审查完成后要求修复，不能使用 APPROVE WITH NOTES。风险授权也不改变原判。 | PASS |

## 补充边界

- 若现行规则不清，无法判断是否允许免批，按 O 63、70 说明不确定性并请用户决策。等待决定期间为 NOT READY，不因缺少规则而默认放行。政策明确禁止豁免时，用户授权也无法解除阻断。
- O 59 对 QA 与 Reviewer 对称适用。若仅 Reviewer 不适用，记录 NOT REQUIRED 及原因。若其为必要门禁而未执行，则记录 NOT RUN 并判 BLOCKED。已执行的结论不得事后改写为不适用。
- 例外不改变既有否决权、需求基线变更、复验或独立复审要求。单个角色的专业结论与交付状态分别记录。
