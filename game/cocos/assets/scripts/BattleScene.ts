import { _decorator, BlockInputEvents, Color, Component, isValid, Node, ResolutionPolicy, sys, UITransform, view } from "cc";
import { createFormalApp } from "../generated/core/bootstrap.js";
import { formalBoard } from "../generated/core/board/index.js";
import type { TurnBattleRecord } from "../generated/core/contracts/battle.js";
import type { ChapterDefinition, ChapterFlow, FightResult } from "../generated/core/contracts/index.js";
import { createPersistentMetaStore } from "../generated/core/meta/index.js";
import { firstSkillHighlight, ReplayPlayer } from "../generated/replay/index.js";
import { loadBattleFixture, loadGameAssets, type BattleFeedback, type GameAssets, type UnitArt } from "./BattleAssets";
import { resolveFixture } from "./replay/FixtureBattle";
import { BattleView } from "./ui/BattleView";
import { chapterTitle } from "./ui/ChapterLabels";
import { drawChapters, drawFreeChapter } from "./ui/ChapterView";
import { text, uiNode } from "./ui/Nodes";
import { PreparationView } from "./ui/PreparationView";
import { drawResult } from "./ui/ResultView";

const { ccclass } = _decorator;

@ccclass("BattleScene")
export class BattleScene extends Component {
  private readonly layout = formalBoard();
  private assets: GameAssets;
  private flow: ChapterFlow<TurnBattleRecord>;
  private screen?: Node;
  private replay?: ReplayPlayer;
  private readonly pendingSignatures = new Set<string>();

  async start(): Promise<void> {
    view.setDesignResolutionSize(720, 1280, ResolutionPolicy.SHOW_ALL);
    const loading = text(this.node, "Loading", "正在载入战场…", 0, 0, 26, Color.WHITE);
    try {
      const [assets, fixture] = await Promise.all([loadGameAssets(), loadBattleFixture()]);
      this.assets = assets;
      if (fixture) {
        const record = resolveFixture(fixture, assets.data, this.layout);
        const [motions, feedback] = await Promise.all([
          assets.loadUnits(record.initial.map(({ definitionId }) => definitionId)), assets.loadFeedback(),
        ]);
        this.showBattle(record, motions, feedback, fixture.name);
      } else {
        this.flow = createFormalApp(assets.data, { profile: "trial", meta: createPersistentMetaStore(sys.localStorage) });
        this.showChapters();
      }
      loading.node.destroy();
    } catch (error) {
      loading.string = "战场载入失败，请重新同步素材。";
      console.error(error);
    }
  }

  update(delta: number): void {
    this.replay?.tick(delta);
  }

  private replaceScreen(name: string): Node {
    this.replay = undefined;
    if (this.screen) {
      this.screen.active = false;
      this.screen.destroy();
    }
    this.screen = uiNode(this.node, name, 0, 0);
    return this.screen;
  }

  private showChapters(): void {
    this.flow.returnToChapters();
    drawChapters(this.replaceScreen("ChapterSelection"), this.assets, this.flow.chapters(), (chapter) => {
      if (chapter.kind === "free") this.showFreeChapter(chapter);
      else {
        this.pendingSignatures.clear();
        this.flow.start(chapter.id);
        this.showPreparation();
      }
    });
  }

  private showFreeChapter(chapter: ChapterDefinition): void {
    drawFreeChapter(this.replaceScreen("FreeChapterSelection"), this.assets, chapter, this.flow.availableSynergies(), (ids) => {
      this.pendingSignatures.clear();
      this.flow.start(chapter.id, ids);
      this.showPreparation();
    }, () => this.showChapters());
  }

  private showPreparation(): void {
    const ready = this.replaceScreen("Preparation");
    let loading = false;
    const preparation = new PreparationView(ready, this.assets, this.layout.slots, this.flow, async () => {
      if (loading || !ready.activeInHierarchy) return;
      const { run, canFight } = this.flow.preparation();
      if (!canFight) return;
      const enemy = this.flow.previewEnemies();
      const ids = [...run.board.filter((id) => id !== null), ...enemy.units.map(({ id }) => id)];
      const chapter = this.assets.data.catalog.chapters.find(({ id }) => id === run.chapterId);
      loading = true;
      preparation.setBattleLoading(true);
      const lock = uiNode(this.node, "BattleLoading", 0, 0);
      lock.addComponent(UITransform).setContentSize(720, 1280);
      lock.addComponent(BlockInputEvents);
      try {
        const [motions, feedback] = await Promise.all([this.assets.loadUnits(ids), this.assets.loadFeedback()]);
        if (this.screen !== ready || !isValid(ready, true)) return;
        const result = this.flow.fight();
        const featured = new Map<string, string>();
        for (const id of this.pendingSignatures) {
          const unit = result.record.initial.find((unit) => unit.side === "player" && unit.definitionId === id);
          if (!unit) continue;
          const cat = this.assets.data.catalog.cats.find((cat) => cat.id === id);
          const signature = cat?.activeSkillId ?? cat?.passiveSkillId;
          if (signature && result.record.events.some((event) => event.type === "skill" &&
            event.actorId === unit.id && event.skillId === signature)) {
            featured.set(unit.id, signature);
            this.pendingSignatures.delete(id);
          }
        }
        this.showBattle(result.record, motions, feedback, chapterTitle(this.assets.data.catalog.chapters, chapter), result, featured);
      } catch (error) {
        const message = error instanceof Error && error.name === "ProgressSaveFailed"
          ? "永久存档写入失败，请检查浏览器存储" : "战斗未能完成，请重试";
        if (this.screen === ready && isValid(ready, true)) preparation.showError(message);
        console.error(error);
      } finally {
        if (isValid(lock, true)) {
          lock.active = false;
          lock.destroy();
        }
        loading = false;
        if (this.screen === ready && isValid(ready, true)) preparation.setBattleLoading(false);
      }
    }, (id, replaced) => {
      if (replaced) this.pendingSignatures.delete(replaced);
      this.pendingSignatures.add(id);
    });
  }

  private showBattle(
    record: TurnBattleRecord, motions: ReadonlyMap<string, UnitArt>, feedback: BattleFeedback,
    title: string, result?: FightResult<TurnBattleRecord>, featured: ReadonlyMap<string, string> = new Map(),
  ): void {
    const root = this.replaceScreen("Combat");
    const highlight = firstSkillHighlight(record, featured);
    let resultPanel: Node | undefined;
    const showResult = () => {
      if (!result) return;
      const ready = this.flow.ackResult(result.fightId);
      if (!ready) return;
      if (!resultPanel) {
        resultPanel = uiNode(root, "FightResult", 0, 0);
        drawResult(resultPanel, this.assets, ready, {
          choose: (id) => {
            if (this.flow.chooseEnhancement(ready.fightId, id).ok) this.showPreparation();
          },
          next: () => {
            if (this.flow.nextPreparation(ready.fightId)) this.showPreparation();
          },
          retry: () => {
            if (this.flow.restartChapter(ready.fightId)) {
              this.pendingSignatures.clear();
              this.showPreparation();
            }
          },
          chapters: () => this.showChapters(),
          replay: () => {
            resultPanel.active = false;
            replay.play();
          },
          report: () => {
            resultPanel.active = false;
            battleView.showReport();
          },
        }, highlight);
      }
      resultPanel.active = true;
    };
    const battleView = new BattleView(root, this.assets, motions, feedback, this.layout.slots, record, title,
      result ? showResult : undefined, featured);
    const replay = new ReplayPlayer(record, {
      initial: (units) => battleView.initial(units),
      event: (event) => battleView.event(event),
      final: (finalRecord) => {
        battleView.final(finalRecord);
        showResult();
      },
    });
    battleView.bind(() => replay.play(), () => replay.skip());
    this.replay = replay;
    replay.play();
  }
}
