import "./playful.css";
import { trackSiteEvent, type SiteCtaPosition } from "./analytics";
import { SITE_CONFIG } from "./siteConfig";

type SlotStatus = "pending" | "claimed" | "completed";

interface RelaySlot {
  id: string;
  stage: number;
  parallel?: string;
  name: string;
  output: string;
  status: SlotStatus;
  assignee: string | null;
}

interface RelayPreset {
  id: string;
  label: string;
  episode: string;
  slots: RelaySlot[];
}

const PRESETS: RelayPreset[] = [
  {
    id: "manga",
    label: "漫画汉化",
    episode: "群星旧书店 · 第 14 话",
    slots: [
      { id: "m1", stage: 1, name: "图源", output: "raw_36p.zip", status: "completed", assignee: "夏目" },
      { id: "m2", stage: 2, parallel: "1/2", name: "翻译", output: "初翻稿.docx", status: "completed", assignee: "小王" },
      { id: "m3", stage: 2, parallel: "2/2", name: "修图", output: "涂白包.zip", status: "pending", assignee: null },
      { id: "m4", stage: 3, name: "校对", output: "定稿.docx", status: "pending", assignee: null },
      { id: "m5", stage: 4, name: "嵌字", output: "成图包.zip", status: "pending", assignee: null },
    ],
  },
  {
    id: "novel",
    label: "轻小说双校",
    episode: "白昼庭院 · 第二卷第三章",
    slots: [
      { id: "n1", stage: 1, name: "初翻", output: "正文初稿.docx", status: "completed", assignee: "白羽" },
      { id: "n2", stage: 2, parallel: "1/2", name: "一校", output: "名词已核", status: "completed", assignee: "千秋" },
      { id: "n3", stage: 2, parallel: "2/2", name: "润色", output: "润色稿.docx", status: "claimed", assignee: "你" },
      { id: "n4", stage: 3, name: "排书统稿", output: "成书.epub", status: "pending", assignee: null },
    ],
  },
  {
    id: "sub",
    label: "字幕后期",
    episode: "夜航船 · EP.06",
    slots: [
      { id: "s1", stage: 1, name: "听译初轴", output: "初轴.ass", status: "completed", assignee: "阿凛" },
      { id: "s2", stage: 2, parallel: "1/2", name: "屏幕字特效", output: "特效层.ass", status: "pending", assignee: null },
      { id: "s3", stage: 2, parallel: "2/2", name: "时轴校对", output: "终轴.ass", status: "completed", assignee: "林檎" },
      { id: "s4", stage: 3, name: "压制终审", output: "成片_1080p.mp4", status: "pending", assignee: null },
    ],
  },
];

function clonePresets(): Record<string, RelaySlot[]> {
  return Object.fromEntries(PRESETS.map((p) => [p.id, p.slots.map((s) => ({ ...s }))]));
}

function mountRelayBoard(): void {
  const root = document.getElementById("relay-app");
  if (!root) return;

  let activeId = "manga";
  let state = clonePresets();
  let feedMsg = "小王刚交了「翻译」，点一下旁边的「修图」试试交齐并行组吧！";
  let copiedCredits = false;

  function render(): void {
    if (!root) return;
    const preset = PRESETS.find((p) => p.id === activeId) ?? PRESETS[0];
    const slots = state[preset.id] ?? preset.slots;

    const stageNums = Array.from(new Set(slots.map((s) => s.stage))).sort((a, b) => a - b);
    const unlocked: Record<number, boolean> = {};
    for (const st of stageNums) {
      if (st === 1) {
        unlocked[st] = true;
      } else {
        const prev = slots.filter((s) => s.stage === st - 1);
        unlocked[st] = prev.length > 0 && prev.every((s) => s.status === "completed");
      }
    }

    const doneCount = slots.filter((s) => s.status === "completed").length;

    const tabsHtml = PRESETS.map(
      (p) =>
        `<button type="button" role="tab" class="relay-tab" data-preset="${p.id}" aria-selected="${p.id === preset.id}">${p.label}</button>`,
    ).join("");

    const colsHtml = stageNums
      .map((st) => {
        const stSlots = slots.filter((s) => s.stage === st);
        const isOpen = unlocked[st];
        const laterCompleted = slots.some((s) => s.stage > st && s.status === "completed");

        const cardsHtml = stSlots
          .map((slot) => {
            const badge =
              slot.status === "completed"
                ? `<span class="relay-badge relay-badge--done">已完成 ✓</span>`
                : slot.status === "claimed"
                  ? `<span class="relay-badge relay-badge--doing">${isOpen ? "制作中" : "已占坑"}</span>`
                  : `<span class="relay-badge relay-badge--wait">等你接棒</span>`;

            const meta =
              slot.status === "completed"
                ? `${slot.assignee} · ${slot.output}`
                : slot.assignee
                  ? `担当：${slot.assignee}`
                  : "空缺小格 · 点击就能认领";

            let actionHtml = "";
            if (slot.status === "pending") {
              actionHtml = `<button type="button" class="relay-act ${isOpen ? "relay-act--fill" : ""}" data-act="claim" data-id="${slot.id}">${isOpen ? "我来接棒" : "提前占坑"}</button>`;
            } else if (slot.status === "claimed" && isOpen) {
              actionHtml = `<button type="button" class="relay-act relay-act--ink" data-act="submit" data-id="${slot.id}">交稿啦</button><button type="button" class="relay-act" data-act="abandon" data-id="${slot.id}">放回</button>`;
            } else if (slot.status === "claimed" && !isOpen) {
              actionHtml = `<button type="button" class="relay-act" data-act="abandon" data-id="${slot.id}">取消占坑</button>`;
            } else if (slot.status === "completed" && !laterCompleted) {
              actionHtml = `<button type="button" class="relay-act" data-act="reject" data-id="${slot.id}">打回微调</button>`;
            }

            return `
              <div class="relay-slot">
                <div>
                  <div class="relay-slot__top">
                    <span class="relay-slot__name">${slot.name}${slot.parallel ? ` · ${slot.parallel}` : ""}</span>
                    ${badge}
                  </div>
                  <p class="relay-slot__meta">${meta}</p>
                </div>
                ${actionHtml ? `<div class="relay-slot__actions">${actionHtml}</div>` : ""}
              </div>
            `;
          })
          .join("");

        return `
          <div class="relay-col" data-locked="${!isOpen}">
            <div class="relay-col__head">
              <span>第 ${st} 棒${stSlots.length > 1 ? " · 并行" : ""}</span>
              <span class="${isOpen ? "relay-col__state--open" : ""}">${isOpen ? "● 已解锁" : `等第 ${st - 1} 棒`}</span>
            </div>
            ${cardsHtml}
          </div>
        `;
      })
      .join("");

    root.innerHTML = `
      <div class="relay-top">
        <div class="relay-tabs" role="tablist" aria-label="选择演示流程">${tabsHtml}</div>
        <div class="relay-status-pill">
          <img src="/art/mascot-run.webp" alt="">
          <span>${preset.episode} · 已完成 <b>${doneCount} / ${slots.length}</b> 格</span>
        </div>
        <div class="relay-tools">
          <button type="button" class="relay-mini-btn" data-tool="copy">${copiedCredits ? "名单已复制 ✓" : "复制参与名单"}</button>
          <button type="button" class="relay-mini-btn" data-tool="reset">重来一次</button>
        </div>
      </div>
      <div class="relay-lanes" data-cols="${stageNums.length}">${colsHtml}</div>
      <div class="relay-feed">
        <span>⚡ ${feedMsg}</span>
      </div>
    `;
  }

  root.addEventListener("click", (ev) => {
    const btn = (ev.target as HTMLElement).closest("button");
    if (!btn) return;

    const presetAttr = btn.dataset.preset;
    if (presetAttr) {
      activeId = presetAttr;
      trackSiteEvent("site_sandbox_action", { preset: activeId, action: "switch_tab" });
      const p = PRESETS.find((x) => x.id === activeId) ?? PRESETS[0];
      feedMsg = `已切换到「${p.episode}」，点任意小格试试看！`;
      render();
      return;
    }

    const tool = btn.dataset.tool;
    const preset = PRESETS.find((x) => x.id === activeId) ?? PRESETS[0];
    const slots = state[preset.id] ?? preset.slots;

    if (tool === "reset") {
      trackSiteEvent("site_sandbox_action", { preset: preset.id, action: "reset" });
      state[preset.id] = preset.slots.map((s) => ({ ...s }));
      feedMsg = `已把「${preset.episode}」恢复到初始状态。`;
      render();
      return;
    }

    if (tool === "copy") {
      trackSiteEvent("site_sandbox_action", { preset: preset.id, action: "copy_roster" });
      const lines = [
        preset.episode,
        ...slots.filter((s) => s.assignee).map((s) => `${s.name}：${s.assignee}`),
      ];
      void navigator.clipboard?.writeText(lines.join("\n")).catch(() => {});
      copiedCredits = true;
      render();
      window.setTimeout(() => {
        copiedCredits = false;
        render();
      }, 1800);
      return;
    }

    const act = btn.dataset.act;
    const id = btn.dataset.id;
    if (!act || !id) return;

    const target = slots.find((s) => s.id === id);
    if (!target) return;

    if (act === "claim") {
      trackSiteEvent("site_sandbox_action", { preset: preset.id, action: "claim" });
      target.status = "claimed";
      target.assignee = "你";
      feedMsg = `你接下了「${target.name}」，准备好就能一键交稿！`;
    } else if (act === "abandon") {
      trackSiteEvent("site_sandbox_action", { preset: preset.id, action: "abandon" });
      target.status = "pending";
      target.assignee = null;
      feedMsg = `「${target.name}」已放回空缺状态，其他小伙伴可以来接。`;
    } else if (act === "submit") {
      trackSiteEvent("site_sandbox_action", { preset: preset.id, action: "submit" });
      target.status = "completed";
      const allDone = slots.every((s) => s.status === "completed");
      const stageDone = slots
        .filter((s) => s.stage === target.stage)
        .every((s) => s.status === "completed");
      const nextNames = slots
        .filter((s) => s.stage === target.stage + 1)
        .map((s) => s.name);

      if (allDone) {
        feedMsg = `太棒啦！「${preset.episode}」整话圆满收工，可自动触发后续打包脚本！`;
      } else if (stageDone && nextNames.length > 0) {
        feedMsg = `第 ${target.stage} 棒并行组全部交齐，下一棒「${nextNames.join(" / ")}」自动亮起解锁！`;
      } else {
        feedMsg = `「${target.name}」已交稿（${target.output}），同时自动发出了 Webhook 信号。`;
      }
    } else if (act === "reject") {
      trackSiteEvent("site_sandbox_action", { preset: preset.id, action: "reject" });
      target.status = "claimed";
      feedMsg = `「${target.name}」已打回微调，后续阶段会安全收起等待重交。`;
    }

    render();
  });

  render();
}

function mountQqCopy(): void {
  const qqTextEl = document.getElementById("qq-number-text");
  if (qqTextEl) {
    qqTextEl.textContent = SITE_CONFIG.qqNumber;
  }
  const qqTipEl = document.getElementById("qq-tip-text");
  if (qqTipEl) {
    qqTipEl.textContent = SITE_CONFIG.qqTip;
  }

  document.querySelectorAll<HTMLElement>("[data-copy-qq]").forEach((el) => {
    el.addEventListener("click", () => {
      const source = el.tagName.toLowerCase() === "a" ? "closing_cta" : "ticket_button";
      trackSiteEvent("site_qq_copy", { source });
      void navigator.clipboard?.writeText(SITE_CONFIG.qqNumber).catch(() => {});
      const labelEl = document.getElementById("qq-copy-label");
      if (labelEl) {
        const prev = labelEl.textContent;
        labelEl.textContent = "已复制 QQ 号 ✓";
        window.setTimeout(() => {
          labelEl.textContent = prev;
        }, 1800);
      }
    });
  });
}

function resolvePosition(el: HTMLElement): SiteCtaPosition {
  if (el.closest("header")) return "nav";
  if (el.closest("footer")) return "footer";
  return "hero";
}

function mountCtaAnalytics(): void {
  document.addEventListener("click", (ev) => {
    const anchor = (ev.target as HTMLElement | null)?.closest("a");
    if (!anchor) return;
    const href = anchor.getAttribute("href") ?? "";
    if (href === "#contact") {
      trackSiteEvent("site_contact_click", { position: resolvePosition(anchor) });
    } else if (href.includes("github.com/longlian-online/")) {
      trackSiteEvent("site_github_click", { position: resolvePosition(anchor) });
    }
  });
}

mountRelayBoard();
mountQqCopy();
mountCtaAnalytics();
