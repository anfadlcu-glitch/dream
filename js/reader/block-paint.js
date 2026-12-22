// @ts-check
/** 게시판·메신저 꾸밈을 화면에 입히기 (독자 화면과 보며 고치기가 같이 써요) */
import { paintProps } from '../engine/block-paint.js?v=ntc1';

const painted = new WeakSet();

export function applyPaint(node, type, paint) {
  if (!paint && !painted.has(node)) return node; // 꾸밈 없는 블록은 그대로
  painted.add(node);
  for (const c of [...node.classList]) if (/^pt-(?!card$)/.test(c)) node.classList.remove(c);
  for (const name of [...node.style]) if (name.startsWith('--pt-')) node.style.removeProperty(name);
  const { classes, vars } = paintProps(type, paint);
  node.classList.add(...classes);
  for (const [k, v] of Object.entries(vars)) node.style.setProperty(k, v);
  return node;
}
