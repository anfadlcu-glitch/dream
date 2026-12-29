/**
 * [멈춤]: 화면에 아무것도 그리지 않고 잠깐(기본 0.8초) 쉰 뒤 다음 문단으로
 * 탭하면(빨리감기) 바로 넘어가고, '연출 효과 끄기'를 켜면 쉬지 않아요.
 */
export async function drawPause(block, ctx) {
  if (ctx.instant) return;
  ctx.hush?.(); // 한 화면 모드: 상자를 비워 두고 뜸을 들여요
  await ctx.wait(typeof block.ms === 'number' ? block.ms : 800);
}
