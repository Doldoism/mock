import { Component } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Chapter, ChoiceQuestion, ClozeQuestion, Paper, Question, TermQuestion } from "../types";
import { ClozePrompt, TermTokens } from "../components/QuestionBlocks";
import { Icon } from "../components/icons";
import { optionLetter } from "../components/ui";
import { isChoice, isCloze, isTerm } from "../lib/questions";

const ZOOM_MIN = 70;
const ZOOM_MAX = 130;
const ZOOM_STEP = 10;
const ZOOM_DEFAULT = 100;
const ZOOM_KEY = "mock:preview:scale";
const BASE_FONT_PX = 15;
const ZOOM_LEVELS = Array.from({ length: (ZOOM_MAX - ZOOM_MIN) / ZOOM_STEP + 1 }, (_, i) => ZOOM_MIN + i * ZOOM_STEP);

function clampScale(value: number): number {
  if (!Number.isFinite(value)) return ZOOM_DEFAULT;
  const stepped = Math.round(value / ZOOM_STEP) * ZOOM_STEP;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, stepped));
}

function loadScale(): number {
  try {
    const raw = window.localStorage.getItem(ZOOM_KEY);
    return raw === null ? ZOOM_DEFAULT : clampScale(Number(raw));
  } catch {
    return ZOOM_DEFAULT;
  }
}

function saveScale(value: number) {
  try {
    window.localStorage.setItem(ZOOM_KEY, String(value));
  } catch {
    // 存储不可用时缩放只在本次打开内生效
  }
}

/** 中药卷章节标题带「学科+试卷名 · 」前缀，目录和章题只留后面的短名。 */
function chapterLabel(chapter: Chapter): string {
  if (chapter.title.includes(" · ") && chapter.chapter) return chapter.chapter;
  return chapter.title;
}

function chapterHasNumber(label: string): boolean {
  return /^第[一二三四五六七八九十百零\d]+章/.test(label);
}

function activeChapterIndex(scroller: HTMLElement): number {
  const nodes = scroller.querySelectorAll<HTMLElement>("[data-chapter-index]");
  if (nodes.length === 0) return 0;
  if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) {
    return Number(nodes[nodes.length - 1].dataset.chapterIndex ?? nodes.length - 1);
  }
  let current = 0;
  const marker = scroller.scrollTop + 24;
  nodes.forEach((node) => {
    if (node.offsetTop <= marker) current = Number(node.dataset.chapterIndex ?? 0);
  });
  return current;
}

function PreviewOptions({ question }: { question: ChoiceQuestion }) {
  const answers = new Set(question.answer);
  const twoCol =
    question.options.length >= 4 && question.options.every((opt) => opt.text.trim().length <= 18);
  return (
    <ul class={`pv-options${twoCol ? " is-two-col" : ""}`}>
      {question.options.map((opt, idx) => {
        const right = answers.has(opt.id);
        return (
          <li key={opt.id} class={`pv-opt${right ? " is-correct" : ""}`}>
            <span class="pv-opt-badge">{optionLetter(idx)}</span>
            <span class="pv-opt-text">{opt.text}</span>
            {right ? (
              <span class="pv-opt-mark" title="正确答案">
                <Icon name="tick" />
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function PreviewClozeExtra({ question }: { question: ClozeQuestion }) {
  const alternatives = question.blanks
    .map((blank, idx) => ({ no: idx + 1, answers: blank.answers.slice(1) }))
    .filter((item) => item.answers.length > 0);
  if (alternatives.length === 0) return null;
  return (
    <p class="pv-alt">
      {alternatives.map((item, idx) => (
        <span key={item.no}>
          {idx > 0 ? "；" : ""}第 {item.no} 空也可：{item.answers.join(" / ")}
        </span>
      ))}
    </p>
  );
}

function PreviewTermAnswer({ question }: { question: TermQuestion }) {
  return (
    <div class="pv-term-answer">
      <span class="pv-label">答案</span>
      <TermTokens question={question} mode="levels" />
    </div>
  );
}

function PreviewQuestion({ question, number }: { question: Question; number: number }) {
  const explanation = question.explanation?.trim();
  return (
    <article class="pv-q" data-q-key={question.key} aria-label={`第 ${number} 题`}>
      <div class="pv-stem">
        <span class="pv-num">{number}.</span>
        {isCloze(question) ? <ClozePrompt question={question} mode="review" /> : <span>{question.stem}</span>}
      </div>
      {isChoice(question) ? <PreviewOptions question={question} /> : null}
      {isCloze(question) ? <PreviewClozeExtra question={question} /> : null}
      {isTerm(question) ? <PreviewTermAnswer question={question} /> : null}
      {explanation ? (
        <div class="pv-explain">
          <span class="pv-label">解析</span>
          <p class="pv-explain-text">{explanation}</p>
        </div>
      ) : null}
    </article>
  );
}

/** 卷面内容只随试卷变化；滚动高亮、字号调整不触发整卷 vdom diff。 */
class PreviewSheet extends Component<{ paper: Paper; sheetRef: { current: HTMLDivElement | null } }> {
  shouldComponentUpdate() {
    return false;
  }

  render() {
    const { paper, sheetRef } = this.props;
    let sequence = 0;
    const blocks = paper.chapters.map((chapter, index) => {
      const start = sequence;
      sequence += chapter.questions.length;
      const label = chapterLabel(chapter);
      return { chapter, index, start, label, hasNumber: chapterHasNumber(label) };
    });
    return (
      <article class="pv-sheet" ref={sheetRef}>
        {blocks.map(({ chapter, index, start, label, hasNumber }) => (
          <section class="pv-chapter" key={chapter.key} data-chapter-index={index}>
            <header class="pv-chapter-head">
              {hasNumber ? null : <span class="pv-chapter-no">第 {index + 1} 章</span>}
              <h2 class="pv-chapter-title">{label}</h2>
            </header>
            {chapter.questions.map((question, qi) => (
              <PreviewQuestion key={question.key} question={question} number={start + qi + 1} />
            ))}
          </section>
        ))}
      </article>
    );
  }
}

function ZoomRange(props: {
  scale: number;
  onInput: (value: number) => void;
  onGestureStart: () => void;
  onGestureEnd: () => void;
  vertical?: boolean;
}) {
  const { scale, vertical } = props;
  const commonProps = {
    min: ZOOM_MIN,
    max: ZOOM_MAX,
    step: ZOOM_STEP,
    value: scale,
    "aria-label": "卷面字号",
    "aria-valuetext": `${scale}%`,
    onInput: (e: Event) => props.onInput(Number((e.currentTarget as HTMLInputElement).value)),
    onPointerDown: () => props.onGestureStart(),
    onPointerUp: () => props.onGestureEnd(),
    onPointerCancel: () => props.onGestureEnd(),
    onBlur: () => props.onGestureEnd(),
  };
  if (vertical) {
    return (
      <div class="pv-vrange-wrap">
        <div class="pv-vrange-box">
          <input type="range" class="pv-vrange" {...commonProps} />
        </div>
        <div class="pv-vrange-ticks" aria-hidden="true">
          {ZOOM_LEVELS.map((v) => (
            <i key={v} class={v === scale ? "is-on" : ""} />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div class="pv-range-wrap">
      <input type="range" class="pv-range" {...commonProps} />
      <div class="pv-range-ticks" aria-hidden="true">
        {ZOOM_LEVELS.map((v) => (
          <i key={v} class={v === scale ? "is-on" : ""} />
        ))}
      </div>
    </div>
  );
}

export function PaperPreviewView(props: { paper: Paper }) {
  const { paper } = props;
  const [scale, setScale] = useState<number>(() => loadScale());
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [toastScale, setToastScale] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const tocListRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<{ key: string; delta: number } | null>(null);
  const interactionRef = useRef(false);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const pendingScaleRef = useRef<number | null>(null);
  const rafRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const zoomWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveIndex(0);
    const scroller = scrollRef.current;
    if (!scroller) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const current = activeChapterIndex(scroller);
      setActiveIndex((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(measure);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    measure();
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [paper.id]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onDown = (e: PointerEvent) => {
      if (zoomWrapRef.current && !zoomWrapRef.current.contains(e.target as Node)) setZoomOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [zoomOpen]);

  useEffect(
    () => () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (sheet) sheet.style.fontSize = `${((BASE_FONT_PX * scale) / 100).toFixed(2)}px`;

    const anchor = anchorRef.current;
    if (!anchor) return;
    if (!interactionRef.current) anchorRef.current = null;
    const scroller = scrollRef.current;
    if (!scroller) return;
    const target = Array.from(scroller.querySelectorAll<HTMLElement>(".pv-q")).find(
      (node) => node.dataset.qKey === anchor.key,
    );
    if (target) scroller.scrollTop = Math.max(0, target.offsetTop - anchor.delta);
    setActiveIndex((prev) => {
      const current = activeChapterIndex(scroller);
      return prev === current ? prev : current;
    });
  }, [scale]);

  function captureAnchor() {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const top = scroller.getBoundingClientRect().top;
    const node = Array.from(scroller.querySelectorAll<HTMLElement>(".pv-q")).find(
      (item) => item.getBoundingClientRect().bottom > top + 4,
    );
    anchorRef.current = node
      ? { key: node.dataset.qKey ?? "", delta: node.getBoundingClientRect().top - top }
      : null;
  }

  function beginZoomGesture() {
    interactionRef.current = true;
    captureAnchor();
  }

  function endZoomGesture() {
    interactionRef.current = false;
    anchorRef.current = null;
  }

  function showZoomToast(next: number) {
    setToastScale(next);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastScale(null), 950);
  }

  function commitScale(next: number) {
    if (next === scaleRef.current) return;
    if (!interactionRef.current) captureAnchor();
    scaleRef.current = next;
    setScale(next);
    saveScale(next);
    showZoomToast(next);
  }

  // 指针拖动滑条时每帧最多提交一次，减少连续 input 事件造成的重复布局；键盘方向键立即生效
  function scheduleScale(next: number) {
    if (next === scaleRef.current && pendingScaleRef.current === null) return;
    pendingScaleRef.current = next;
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      const target = pendingScaleRef.current;
      pendingScaleRef.current = null;
      if (target !== null) commitScale(target);
    });
  }

  function handleRangeInput(raw: number) {
    const next = clampScale(raw);
    if (interactionRef.current) scheduleScale(next);
    else commitScale(next);
  }

  function resetScale() {
    commitScale(ZOOM_DEFAULT);
  }

  function jumpToChapter(index: number) {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const target = scroller.querySelector<HTMLElement>(`[data-chapter-index="${index}"]`);
    if (!target) return;
    // 长卷可能有数万像素，章节跳转直接定位，避免平滑滚动拖很久
    scroller.scrollTop = Math.max(0, target.offsetTop - 8);
    setActiveIndex(index);

    const list = tocListRef.current;
    if (list && list.scrollWidth > list.clientWidth + 1) {
      const item = list.querySelector<HTMLElement>(`[data-toc-index="${index}"]`);
      if (item) {
        const listRect = list.getBoundingClientRect();
        const itemRect = item.getBoundingClientRect();
        const max = list.scrollWidth - list.clientWidth;
        list.scrollLeft = Math.min(max, Math.max(0, list.scrollLeft + itemRect.left - listRect.left - 2));
      }
    }
  }

  return (
    <section class="view view-preview view-anim" aria-label="全卷预览">
      <div class="pv-frame">
        <div class="pv-side">
          <nav class="pv-toc" aria-label="章节">
            <p class="pv-toc-label">章节</p>
            <div class="pv-toc-list" ref={tocListRef}>
              {paper.chapters.map((chapter, index) => (
                <button
                  key={chapter.key}
                  type="button"
                  data-toc-index={index}
                  class={`pv-toc-item${activeIndex === index ? " is-active" : ""}`}
                  title={chapter.title}
                  aria-current={activeIndex === index ? "true" : undefined}
                  onClick={() => jumpToChapter(index)}
                >
                  <span class="pv-toc-no">{String(index + 1).padStart(2, "0")}</span>
                  <span class="pv-toc-name">{chapterLabel(chapter)}</span>
                </button>
              ))}
            </div>
          </nav>

          <div class="pv-zoom-desk" role="group" aria-label="卷面字号">
            <div class="pv-zoom-top">
              <span class="pv-zoom-label">字号</span>
              <button
                type="button"
                class="pv-zoom-val"
                title="恢复 100%"
                aria-label={`当前 ${scale}%，点击恢复 100%`}
                onClick={resetScale}
              >
                {scale}%
              </button>
            </div>
            <div class="pv-zoom-row">
              <button
                type="button"
                class="pv-zoom-step"
                aria-label="缩小内容"
                disabled={scale <= ZOOM_MIN}
                onClick={() => commitScale(scale - ZOOM_STEP)}
              >
                −
              </button>
              <ZoomRange
                scale={scale}
                onInput={handleRangeInput}
                onGestureStart={beginZoomGesture}
                onGestureEnd={endZoomGesture}
              />
              <button
                type="button"
                class="pv-zoom-step"
                aria-label="放大内容"
                disabled={scale >= ZOOM_MAX}
                onClick={() => commitScale(scale + ZOOM_STEP)}
              >
                +
              </button>
            </div>
          </div>

          <div class="pv-zoom-wrap" ref={zoomWrapRef}>
            <button
              type="button"
              class={`pv-zoom-trigger${scale !== ZOOM_DEFAULT ? " is-changed" : ""}`}
              aria-label={`调整卷面字号，当前 ${scale}%`}
              aria-expanded={zoomOpen}
              onClick={() => setZoomOpen((v) => !v)}
            >
              <span class="pv-aa" aria-hidden="true">
                Aa
              </span>
              <span>字号</span>
            </button>
            {zoomOpen ? (
              <div class="pv-zoom-pop" role="group" aria-label="调整字号">
                <div class="pv-zoom-pop-head">
                  <span>字号</span>
                  <button
                    type="button"
                    class="pv-zoom-val"
                    title="恢复 100%"
                    aria-label={`当前 ${scale}%，点击恢复 100%`}
                    onClick={resetScale}
                  >
                    {scale}%
                  </button>
                </div>
                <ZoomRange
                  scale={scale}
                  onInput={handleRangeInput}
                  onGestureStart={beginZoomGesture}
                  onGestureEnd={endZoomGesture}
                  vertical
                />
              </div>
            ) : null}
          </div>
        </div>

        <div class="pv-scroll" ref={scrollRef}>
          <PreviewSheet paper={paper} sheetRef={sheetRef} />
        </div>
      </div>

      {toastScale !== null ? (
        <div class="pv-zoom-toast" aria-live="polite">
          <span key={toastScale}>{toastScale}%</span>
        </div>
      ) : null}
    </section>
  );
}
