# Cocos 战场素材

`presentation.json` 中的 `cats.orange.motion` 和 `cats.lihua.motion` 分别指向[橘猫图集](../../art/战斗素材/02_橘猫/motion.json)和[狸花猫图集](../../art/战斗素材/01_狸花猫/motion.json)。每格 264 × 192，按 704 × 512 的完整画布等比显示，保留原始脚底基线。两者的待机图集单独加载，另外两张图集在对应猫咪参战时加载，战斗结束后复用。源图朝左，场上按原规则镜像。

`cats.american.motion` 指向[美国短毛猫图集](../../art/战斗素材/07_美国短毛猫/motion.json)。待机独立加载，布阵上场才加载 `listen`，两轮待机后插入一次探听。参战加载攻击与胜利两张图集。「银纹卷风」按技能与伤害事件依次播放 `coil / whirl`，普攻使用 `windup / swipe`。

`cats.russian.motion` 指向[俄罗斯蓝猫图集](../../art/战斗素材/14_俄罗斯蓝猫/motion.json)。待机、布阵追影分别加载。参战时加载三张图集，`stare` 对应「月瞳凝视」，参战时另载[六张专属图集](../../art/战斗反馈/专属技能/俄罗斯蓝猫/)，标签和水滴跟随施放，目标月纹和降攻标记跟随属性事件，`paws / guard` 分别由「并爪」技能和护盾事件触发，`windup / swipe` 只用于普攻。

`cats.siamese.motion` 指向[暹罗猫图集](../../art/战斗素材/10_暹罗猫/motion.json)。待机和应声分开加载，布阵三轮待机后应声。战斗按需加载两张基础动作图集和[风铃探远十二张图集](../../art/战斗反馈/专属技能/暹罗猫/)。`listenBell / listenHold` 接 `bellReach / bellSwipe` 或 `listenRest`。普通回合仍用 `windup / swipe`，旧 `neck` 留作缺图回退。

`cats.bengal.motion` 指向[孟加拉猫图集](../../art/战斗素材/13_孟加拉猫/motion.json)。待机和布阵试跳单独加载。开场护盾使用 `perch`，参战时另加载[摘星落桂十二张图集](../../art/战斗反馈/专属技能/孟加拉猫/)。`starPrep` 接 `starRise / starLand` 或 `starSoft`，普攻使用 `windup / swipe`。缺图时回退 `crouch / rise / slam` 或 `shortLeap`。

`cats.sphynx.motion` 指向[斯芬克斯猫图集](../../art/战斗素材/15_斯芬克斯猫/motion.json)。待机独立加载，上阵后加载端坐图集，三轮待机后端坐。参战时加载普攻与受击、护友、胜利三张图集。`approach` 在技能准备时转向队友，`cling` 随护盾发放播放，结束后恢复原朝向。

`cats.fold.motion` 指向[苏格兰折耳猫图集](../../art/战斗素材/16_苏格兰折耳猫/motion.json)。待机独立加载，布阵上场后加载探看动作，三轮待机后触发。战斗分为普攻与受击、治疗、胜利三张图集。「一枕春芽」首次成功时展示卷叶枕，`approach` 后根据下一条事件选择 `foldLean / foldReach / swipe` 或完整 `cling`。从[八张特效图集](../../art/战斗反馈/专属技能/苏格兰折耳猫/)加载标签、露珠和当前档前后景，缺图回退原动作。

`cats.siberian.motion` 指向[西伯利亚猫图集](../../art/战斗素材/20_西伯利亚猫/motion.json)。待机与布阵各一张，三轮待机后迎风藏鼻。参战加载普攻与受击、围一圈、胜利三张图集。有开场羁绊展示时播放 `alert`。技能事件播放 `ruff` 并停在末帧，获得技能护盾时播放 `shield`，警戒羁绊首次护盾用 `guard`。普攻沿用 `windup / swipe`。

`cats.tuxedo.motion` 指向[奶牛猫图集](../../art/战斗素材/05_奶牛猫/motion.json)。待机与布阵独立加载，四轮待机后贴地追声。参战加载普攻与受击、纸鸢探路、胜利三张图集。开场羁绊展示时播放 `alert`。技能事件播放 `peek`，对应的 `stats` 应用事件播放 `range`，三档纸鸢前后层随自身射程生效，持续 800 ms。若紧接普攻，仅播 range 前 14 帧，再走 `windup / swipe`。

`cats.british.motion` 指向[英短二稿乙图集](../../art/战斗素材/06_英国短毛猫/motion.json)。待机、布阵打盹独立加载，参战再加载四张。开场羁绊展示播放 alert，警戒护盾触发 guard。肩撞由 brace 蓄力，伤害事件播放 shoulder，随后恢复 windup / swipe。

`cats.calico.motion` 登记[三花猫甲稿](../../art/战斗素材/03_三花猫/motion.json)。正式绑定 `calico.tilt` 双蝶追花，角色沿用追叶扑。标签 288×208 共 48 帧。三档各含前后层，轻扑 12 帧、追扑 20 帧，352×304，40 ms/帧。目标脚底在 (176,200)。

`cats.tortoiseshell` 使用 [04 原动作](../../art/战斗素材/04_玳瑁猫/)和[灯下解千结图集](../../art/战斗反馈/专属技能/玳瑁猫/)。tag 48 帧、tug 50 帧、spool 47 帧，三档各 24 帧前后层，另有降防文字、闪光、线圈和状态标记。金线端点随双爪与目标坐标更新。

`cats.norwegian.motion` 指向[挪威森林猫图集](../../art/战斗素材/18_挪威森林猫/motion.json)。待机与布阵独立加载，三轮待机后试探高枝。参战加载普攻与受击、松涛落掌、胜利三张图集。开场羁绊展示时播放 `alert`。首放使用二稿金瞳标签，技能事件播放 `lift`，单次伤害事件触发 `slam` 与首稿受击目标三档前后层，下一次普攻使用 `windup / swipe`。

狸花猫普攻使用 `windup / swipe`，技能 `lihua.crouch_pounce` 使用 `crouch / leap`。六张单帧仍按素材表提供兼容资源，图集的实际时长由各片段格数乘以 40 毫秒得出。以下导出命令仅用于橘猫。

如需从橘猫独立动作预览重新导出，在 `game/` 运行 `node tools/export-orange-motion.mjs <独立预览文件路径>`，再运行常规同步。日常构建直接使用已导出的 PNG 和 JSON。

`presentation.json` 关联玩法 ID 与原始美术，并列出战场、招募、候补和战斗反馈切图。猫的头像、帧时长和落地基线取自 [角色素材表](../../art/角色素材表.json)，鼠族侍卫的动作时长和基线由表现配置维护。准备界面载入待机与头像，开战时再载入参战单位的动作帧。

换图时编辑 [原始美术](../../art/README.md) 下的原件。若修改路径、时长或脚底基线，同时更新相应的素材表或表现配置。在 `game/` 运行 `npm run sync:cocos`，再打开 Cocos 预览。运行时副本位于 `cocos/assets/resources/generated/`。

布阵和回放使用用户提供的[秋日庭院](../../art/战场/秋日庭院.png)（`field/courtyard`），章节选择沿用 `field/background`。猫咪采用 B 侧正视角，按[落脚点与尺寸基准](../../docs/02_玩法机制/03_布阵机制.md#落脚点与尺寸基准)核对可见轮廓、爪印和叶片。
