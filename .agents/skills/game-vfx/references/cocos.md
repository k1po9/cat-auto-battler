# Cocos Creator 3.8.8 实施卡
依据 19–26、51、55–58。发行记录与项目指定版本均指向 3.8.8。组件说明是 3.8 系列手册，具体签名、材质宏和各平台能力用本机 3.8.8 核对。以下是候选接法，未在编辑器运行。

1. 在 game/ 下核对 RULEMAP.md、data/formal、scripts/replay 与 cocos/assets/scripts/ui/BattleView.ts 的事件顺序。在 replay/BattleAccents.ts 看现成 WhorlContact 与 ShieldLink。前者已经有 32 段螺旋和 90ms 保持、170ms 淡出，后者可作为授盾起点。不要再画第二条平行连线。现有单个 Graphics 重用时，同类事件重叠会有覆盖风险，先用同帧两目标验证再决定是否扩池。
2. 在同一战斗父节点下按地面、角色、前景、HUD 排序。将掌尖或胸口的世界坐标换到 FX 父节点局部，再记录目标落点。角色朝向反转后检查负缩放是否重复镜像。只跟随尚未脱手的段，落地烟固定在战场。以 720×1280 为设计坐标，浏览器 CSS 像素另算。
3. 导出统一尺寸透明 PNG 帧，同一枢轴，试 2–4px 外扩。用 Sprite 的 spriteFrame 属性做离散帧轨，用 AnimationClip 驱动局部形变，或由回放时钟选帧。非等长持帧用累计时长查表。UIOpacity 管节点透明度，避免父子双重淡出。Tween 只负责装饰，回放暂停和跳转都要同步。
4. ParticleSystem2D 先核对 plist 和图片、发射器模式、寿命、总量与跟随方式。需要精确三枚碎片或确定性回放时优先用带种子的 Sprite。MotionStreak 留给连续位移，重播和瞬移清轨。Graphics 适合验证端点，重复静态形状转图集做对照。
5. 先复用内置 Sprite 材质。确需 Effect 时对照本机内置 2D 着色器处理图集 UV、顶点色、透明和裁切。逐对象改 uniform 可能实例化材质，分批记录材质、Layer、BlendState、模板状态及贴图。别为合批打乱透明遮挡。Web Mobile 与目标小游戏分别构建，对比低配无材质版。
6. 逐次播放用独立代号。取用时复位缩放、角度、透明度、旧图帧和计时。释放时取消针对节点和透明组件的动画、解除回调、清粒子，旧代号回调不能关掉新对象。跳过时从最终状态重建 HUD，不补播过程。
7. 工程根在 game/。授权接入后跑 npm test、npm run typecheck、npm run check-imports，涉及同步时执行 npm run sync:cocos，不手改 cocos/assets/generated/。在 Creator 构建 Web Mobile 后跑 npm run test:web:first-fight，可单跑 -- --motion、-- --feedback、-- --hud、-- --pacing。测试名来自快照，不代表已运行。

### 结果呈现伪代码
    回放收到已结算的呈现事件 e
      如果播放代号已过期或该事件的该段已展示，返回
      同一更新内提交目标姿态、血盾、命中形和浮字
      如果没有实际吸收，略过盾凹陷
      如果没有实际扣血，略过扣血色
      如果仍有护盾，交回状态层显示余量
      如果跳过或结束，取消装饰并从权威快照恢复
动作帧标记可以校准碰撞点，禁止由动画反向结算。事件标识若不含段号，要按真实回放记录区分，不能仅以技能 ID 去重。

### 3.8.8 源码核对
见 62。ParticleSystem2D.stopSystem() 标识已停止并调用模拟器 stop。resetSystem() 清除停止标志并重置模拟器，不能当作静默暂停。池化时避免与 autoRemoveOnFinish 自动移除机制争用节点。试验流程为播放中途停止、观察剩余粒子、隐藏节点、重新取用并重置、检查旧粒子和旧位置是否带入。暂停应服从回放时钟，勿用重播代替。
