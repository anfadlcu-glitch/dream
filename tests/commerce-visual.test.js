import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { boardUnits, changeBoardSource } from '../js/editor/write/block-board.js';
import { commerceVisualFields, readCommerceSource, writeCommerceSource } from '../js/editor/write/commerce-visual.js';

test('제목 없는 중고거래와 배달 원문은 CRLF, 기존 사진·약속·알 수 없는 줄을 그대로 보존한다', () => {
  for (const raw of [
    '[중고거래]\r\n  물건: 꽃병 | 5,000원 | 앞동\r\n  @은우: [사진: 꽃병]\r\n  약속: 토요일',
    '[배달]\r\n  메뉴: 사과 | 2 | 4,000원\r\n  도착: 19:30\r\n  기타: 그대로',
  ]) assert.equal(writeCommerceSource(readCommerceSource(raw)), raw);
});

test('중고거래 말풍선을 바꿔도 사진과 주변 지문은 그대로다', () => {
  const raw = '[중고거래: 장터]\n  물건: 화분 | 10,000원 | 앞동\n  @은우: [사진: 가지]\n  @나: 감사해요';
  const draft = `앞 지문.\n\n${raw}\n\n다음 지문.`;
  const before = parseStory(draft);
  const unit = boardUnits(before,draft).find(b => b.type === 'market');
  const m = readCommerceSource(unit.raw);
  const last = m.rows.at(-1);
  last.values[1] = '잘 키울게요';
  last.dirty = true;
  const edit = changeBoardSource(before,draft,unit,writeCommerceSource(m));
  assert.equal(edit.text,draft.replace('감사해요','잘 키울게요'));
  const block = Object.values(parseStory(edit.text).story.scenes)[0].blocks.find(b => b.type === 'market');
  assert.equal(block.messages[0].photo, '가지');
  assert.deepEqual(block.messages[1], { from:'me',text:'잘 키울게요' });
});

test('배달 메뉴 추가·삭제, 수량·가격 수정은 기존 라이더 메모를 유지하고 안전한 원문으로 저장된다', () => {
  const m = readCommerceSource('[배달: 마트]\n  메뉴: 사과 | 2 | 1,200원\n  메뉴: 배 | 1 | 1,500원\n  라이더: 문 앞!');
  m.rows.splice(1,1,{ kind:'menu',label:'메뉴',values:['바나나','3','500'],dirty:true });
  const parsed = parseStory(writeCommerceSource(m));
  const { items, rider } = Object.values(parsed.story.scenes)[0].blocks[0];
  assert.deepEqual(items,[{name:'사과',qty:2,price:1200},{name:'바나나',qty:3,price:500}]);
  assert.equal(rider,'문 앞!');
  assert.deepEqual(parsed.issues,[]);
  m.rows[1].values[1] = '0';
  assert.equal(writeCommerceSource(m),null);
  m.rows[1].values = ['바나나 | 사과','1','100'];
  assert.equal(writeCommerceSource(m),null);
});

test('보며 고치기의 입력·추가·새로고침 결과가 실제 독자 카드에 즉시 나타난다', async () => {
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.handlers = {};
      this.style = { setProperty() {} }; this.scrollTop = 0; this.ownText = ''; }
    set textContent(s) { this.ownText = s; this.children = []; }
    get textContent() { return this.ownText + this.children.map(c => c.textContent).join(''); }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(k,v) { this.attrs[k] = v; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(k, fn) { this.handlers[k] = fn; }
    descendants() { return this.children.flatMap(c => [c,...c.descendants()]); }
    querySelector(tag) { return this.descendants().find(n => n.tag === tag); }
    focus() {}
  }
  const original = { Node:globalThis.Node, document:globalThis.document };
  globalThis.Node = Element;
  globalThis.document = { createElement:tag=>new Element(tag), createElementNS:(_,tag)=>new Element(tag),
    createTextNode:text=>Object.assign(new Element('#text'),{ ownText:text }) };
  try {
    const field = (root,label) => root.descendants().find(n=>n.tag==='label' && n.children[0].textContent===label).querySelector('input');
    const input = (node,v) => { node.value=v; node.handlers.input(); };
    const click = (root, label) => root.descendants().find(n=>n.tag==='button' && n.textContent===label).handlers.click();
    const market = commerceVisualFields('[중고거래: 장터]\n  물건: 화분 | 10,000원 | 앞동\n  @은우: 안녕하세요');
    input(field(market.node,'물건 이름'),'바질 화분');
    click(market.node,'+ 내 말');
    const messages = market.node.descendants().filter(n=>n.tag==='label' && n.children[0].textContent==='메시지');
    input(messages.at(-1).querySelector('input'),'제가 살게요');
    await Promise.resolve();
    await Promise.resolve();
    assert.ok(market.node.descendants().find(n=>n.className==='mk-info').textContent.includes('바질 화분'));
    assert.ok(market.node.descendants().find(n=>n.className==='sc-list').textContent.includes('제가 살게요'));
    assert.match(market.value(), /@나: 제가 살게요/);

    const delivery = commerceVisualFields('[배달: 마트]\n  가게: 꽃집\n  메뉴: 사과 | 2 | 1200\n  라이더: 노크했어요');
    input(field(delivery.node,'가게 이름'),'과일가게');
    click(delivery.node,'+ 메뉴 추가');
    const menu = delivery.node.descendants().filter(n=>n.tag==='label' && n.children[0].textContent==='메뉴 이름');
    input(menu.at(-1).querySelector('input'),'배');
    const price = delivery.node.descendants().filter(n=>n.tag==='label' && n.children[0].textContent==='단가 (원)');
    input(price.at(-1).querySelector('input'),'1500');
    const order = delivery.node.descendants().find(n=>n.className==='dv-order');
    assert.match(order.textContent,/과일가게.*배 × 1.*3,900/);
    click(delivery.node,'새로고침'); click(delivery.node,'새로고침'); click(delivery.node,'새로고침');
    assert.equal(delivery.node.descendants().find(n=>n.className==='dv-rider').hidden,false);
    assert.match(delivery.value(), /메뉴: 배 \| 1 \| 1500/);
    await Promise.resolve();
  } finally { Object.assign(globalThis,original); }
});
