// 화면 밝기: 기본은 밝은 화면. 독자가 읽기 설정에서 「어둡게」를 켰으면 그리기 전에 바로 어둡게 (하얗게 번쩍이지 않게)
// 모듈보다 먼저, CSS와 함께 읽히는 아주 작은 파일이에요. 저장소가 막힌 브라우저에서도 멈추지 않게 try/catch.
(function () {
  var dark = false;
  try {
    var raw = window.localStorage.getItem('inovel:settings');
    dark = Boolean(raw && JSON.parse(raw).dark === true);
  } catch (e) {
    dark = false;
  }
  document.documentElement.dataset.mode = dark ? 'dark' : 'light';
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#09090B' : '#FFFFFF');
})();
