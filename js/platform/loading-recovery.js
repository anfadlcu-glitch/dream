// 독자 화면의 초기 로딩이 오래 걸려도 사용자가 빠져나갈 수 있게 해요.
// 리더 모듈과 독립적으로 동작하고, 정상 응답이 오면 원래 로딩 화면과 함께 사라져요.
(() => {
  const panel = document.querySelector('#app > .loading [data-loading-recovery]');
  if (!panel) return;
  panel.querySelector('[data-loading-retry]')?.addEventListener('click', () => location.reload());
  setTimeout(() => {
    if (panel.isConnected) panel.hidden = false;
  }, 10000);
})();
