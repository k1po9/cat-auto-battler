# Cocos 战场素材

`presentation.json` 关联玩法 ID 与原始美术，并列出战场、招募、候补和战斗反馈切图。猫的头像、帧时长和落地基线取自 [角色素材表](../../art/角色素材表.json)，鼠族侍卫的动作时长和基线由表现配置维护。准备界面载入待机与头像，开战时再载入参战单位的动作帧。

换图时编辑 [原始美术](../../art/README.md) 下的原件。若修改路径、时长或脚底基线，同时更新相应的素材表或表现配置。在 `game/` 运行 `npm run sync:cocos`，再打开 Cocos 预览。运行时副本位于 `cocos/assets/resources/generated/`。
