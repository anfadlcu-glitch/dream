// 작품 전체 흩날림 (meta.ambient): 읽는 동안 내내 입자가 날려요.
// three.js가 되면 끊김 없이 되풀이하는 입체 입자, 안 되면 몇 초마다 CSS 입자를 새로 뿌려요.
import { warmGl, playGl } from './gl/runtime.js?v=gl12';
import { GL_PARTICLES } from './gl/fx.js?v=meteor1';
import { screenFx } from '../engine/screen-fx.js?v=meteor1';
import { particles as cssParticles } from './blocks/effect.js?v=meteor5';

/** @param {{ kind: string, size: number, amount: number }} ambient */
export function createAmbient(ambient) {
  let layer = null, timer = 0, want = false, token = 0;
  const ms = screenFx(ambient.kind)?.ms ?? 4000;
  const run = (my) => {
    if (!want || my !== token) return;
    layer = playGl(GL_PARTICLES[ambient.kind]({ size: ambient.size, amount: ambient.amount, ms, loop: true }), Infinity);
    if (layer) return;
    const spawn = () => cssParticles(ambient.kind, { size: ambient.size, amount: Math.max(0.3, ambient.amount * 0.5) });
    spawn();
    timer = setInterval(spawn, ms * 0.5);
  };
  const start = () => {
    if (want) return;
    want = true;
    const my = ++token;
    const loading = warmGl();
    if (loading) loading.then(() => run(my));
    else run(my);
  };
  const stop = () => {
    want = false;
    token++;
    layer?.remove();
    layer = null;
    clearInterval(timer);
    timer = 0;
  };
  return { sync: (allowed) => (allowed ? start() : stop()), stop };
}
