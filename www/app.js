// 문의를 화면 이동 없이 보낸다. 실패하면 쓴 내용이 그대로 남는다.
(function () {
  var form = document.getElementById('form'), say = document.getElementById('say'), done = document.getElementById('done');
  if (!form || !window.fetch || !window.AbortController) return;
  var button = form.querySelector('button'), label = button.textContent, busy = false;

  // 같은 문의를 다시 눌러도 메일이 두 통 가지 않게 하는 표. 내용을 고치면 새로 만든다.
  function newToken() {
    var bytes = crypto.getRandomValues(new Uint8Array(16));
    form.elements.token.value = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  newToken();
  form.addEventListener('input', function () { if (!busy) newToken(); });

  function fail(message) {
    say.textContent = message + ' 쓰신 내용은 그대로 있습니다.';
    say.hidden = false;
    say.scrollIntoView({ block: 'nearest' });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (busy) return;
    var body = new FormData(form), stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 80000);
    busy = true; button.disabled = true; button.textContent = '보내는 중입니다'; say.hidden = true;
    form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = true; });
    fetch(form.getAttribute('action'), { method: 'POST', body: body, headers: { Accept: 'application/json' }, signal: stop.signal })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.ok !== true || !data.number) { fail(data.message || '보내지 못했습니다.'); return; }
        document.getElementById('number').textContent = data.number;
        form.reset(); newToken(); form.hidden = true; done.hidden = false; done.focus();
      })
      .catch(function () { fail('접수됐는지 확인하지 못했습니다. 다시 보내기를 눌러주세요. 이미 접수됐다면 두 번 가지 않습니다.'); })
      .finally(function () {
        clearTimeout(timer); busy = false; button.disabled = false; button.textContent = say.hidden ? label : '다시 보내기';
        form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = false; });
      });
  });
  document.getElementById('again').addEventListener('click', function () { done.hidden = true; form.hidden = false; form.elements.name.focus(); });
})();

// 사건에 맞는 서류와 할 일 보여주기. 글자를 먼저 보여준 뒤에 3D를 불러오고, 문제가 생기면 사진으로 바꾼다.
(function () {
  // 이름, 3D에서 쓰는 이름, 가져올 서류 셋, 놓치면 안 되는 날. 서류 이름을 바꾸면 src/scene.src.js 의 PAPERS 도 고친다.
  var CASES = [
    ['보증금', 'rent', ['임대차계약서', '등기사항증명서', '문자와 이체 내역'], '이사를 먼저 하지 마세요. 임차권등기가 된 것을 확인하고 옮겨야 지금의 권리를 지킵니다.'],
    ['상속', 'heir', ['가족관계증명서', '재산과 빚 목록', '유언장과 메모'], '빚이 더 많다면 상속이 시작된 것을 안 날부터 3개월 안에 법원에 신고합니다.'],
    ['이혼과 양육', 'home', ['혼인관계증명서', '살림과 빚 목록', '아이 돌본 기록'], '재산을 나누어 달라는 청구는 이혼한 날부터 2년 안에 합니다.'],
    ['해고와 임금', 'work', ['근로계약서', '급여명세서', '해고 통지서'], '부당해고 구제 신청은 해고된 날부터 3개월 안에 합니다. 밀린 임금은 3년입니다.']
  ];
  var STEPS = [
    ['말만 오갔어요', 'talk', '오간 말을 날짜 순서로 적어 보세요. 문자와 통화 기록은 불리해 보여도 지우지 마세요.'],
    ['서류를 받았어요', 'paper', '봉투까지 그대로 가져오세요. 받은 날부터 기한을 세는 서류가 많습니다.'],
    ['날짜가 정해졌어요', 'due', '양식보다 전화가 빠릅니다. 서류에 적힌 날짜와 법원 이름을 먼저 불러 주세요.']
  ];
  var root = document.documentElement, $ = function (id) { return document.getElementById(id); }, canvas = $('cv'), form = $('form'), message = form.elements.message, scene = null, c = 0, s = 0, near = false, filled = '';
  function add(box, text, go) { var b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', go); box.appendChild(b); }
  CASES.forEach(function (x, i) { add($('cases'), x[0], function () { c = i; draw(); }); });
  STEPS.forEach(function (x, i) { add($('steps'), x[0], function () { s = i; draw(); }); });
  function draw() {
    [['cases', c], ['steps', s]].forEach(function (x) { Array.from($(x[0]).children).forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === x[1])); }); });
    $('papers').textContent = ''; CASES[c][2].forEach(function (n) { var li = document.createElement('li'); li.textContent = n; $('papers').appendChild(li); });
    $('todo').textContent = STEPS[s][2]; $('limit').textContent = CASES[c][3];
    $('near').hidden = !scene; $('near').textContent = near ? '방 전체 보기' : '탁자 가까이 보기'; document.querySelector('.stage').classList.toggle('close', near);
    if (scene) scene.set(CASES[c][1], STEPS[s][1], near);
  }
  $('near').addEventListener('click', function () { near = !near; draw(); });
  $('book').addEventListener('click', function () {
    var text = '일: ' + CASES[c][0] + '\n지금: ' + STEPS[s][0] + '\n전화받기 좋은 때: ';
    if (!message.value || message.value === filled) { message.value = filled = text; form.elements.kind.value = CASES[c][0]; message.dispatchEvent(new Event('input', { bubbles: true })); }
    $('ask').scrollIntoView();
  });
  // 미리 채운 글에 전화받기 좋은 때를 적지 않으면 보내지 않는다.
  function check() { message.setCustomValidity(/전화받기 좋은 때:\s*$/.test(message.value) ? '전화받기 좋은 때를 적어 주세요.' : ''); }
  message.addEventListener('input', check); form.addEventListener('reset', function () { setTimeout(check); });
  $('dock').hidden = false; draw();   // 고르는 칸은 3D가 없어도 쓸 수 있다.
  function flat() { scene = null; near = false; root.classList.remove('d3'); draw(); }
  if (!root.classList.contains('d3')) return;
  function load() {
    var font = document.fonts ? Promise.race([document.fonts.load('800 40px "Nanum Myeongjo"', '임대차계약서').catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]) : null;
    Promise.all([import('./scene.js'), font]).then(function (all) { return all[0].start(canvas, { still: matchMedia('(prefers-reduced-motion: reduce)').matches, onLost: flat }); }).then(function (x) { scene = x; draw(); canvas.classList.add('on'); }).catch(flat);
  }
  if (document.readyState === 'complete') load(); else addEventListener('load', load);
})();

// 엑셀 파일이나 구글 시트에 적은 가격과 소식을 보여준다. 읽지 못하면 index.html 에 적힌 내용이 그대로 남는다.
(function () {
  if (!window.fetch) return;
  var last = '';
  // 시트에 적힌 글은 태그로 해석하지 않고 글자로만 넣는다.
  function add(parent, tag, text, name) {
    var el = document.createElement(tag);
    if (text) el.textContent = text;
    if (name) el.className = name;
    parent.appendChild(el);
    return el;
  }
  function drawMenu(items) {
    var box = document.getElementById('ct'), groups = {}; box.textContent = '';
    items.forEach(function (item) {
      var name = item.group || '비용', list = groups['$' + name];
      if (!list) { var one = add(box, 'article'); add(one, 'h3', name); list = groups['$' + name] = add(one, 'ul'); }
      var li = add(list, 'li'), price = item.soldout ? '지금은 받지 않습니다' : /^[\d,]+$/.test(item.price) ? Number(item.price.replace(/,/g, '')).toLocaleString('ko-KR') + '원' : item.price;
      add(li, 'b', item.name); add(li, 'span', item.text, 'd'); add(li, 'span', price, 'p');
    });
  }
  function drawNews(items) {
    var section = document.getElementById('news'), box = section.querySelector('.two > div'), notice = document.getElementById('notice'), top = null;
    box.textContent = ''; section.hidden = !items.length;
    document.querySelector('header nav a[href="#news"]').hidden = !items.length;
    items.forEach(function (item) {
      var one = add(box, 'details'), head = add(one, 'summary', item.title);
      if (item.date) add(head, 'span', item.date);
      if (item.text) add(one, 'p', item.text);
      if (item.top && !top) top = { title: item.title, one: one };
    });
    notice.hidden = !top;
    if (top) { notice.textContent = top.title; notice.onclick = function () { top.one.open = true; }; }
  }
  function draw(data) {
    var now = JSON.stringify([data.menu, data.news]);
    if (now !== last) { last = now; if (data.menu) drawMenu(data.menu); if (data.news) drawNews(data.news); }
    return data;
  }
  function read(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(draw); }
  // 읽어 둔 내용을 먼저 보여준다. 구글 시트를 쓰고 1분이 지난 것이면 시트를 다시 읽는다.
  read('content.php').then(function (data) { if (data.more) return read('content.php?refresh=1'); }).catch(function () {});
})();
