// 页面逻辑：无依赖，直接 index.html 打开即可（file:// 与 GitHub Pages 通用）
(function () {
  var D = window.KC_DATA;
  if (!D) { document.body.insertAdjacentHTML('afterbegin', '<p style="padding:20px">data.js 未加载</p>'); return; }

  var q = document.getElementById('q');
  var fCat = document.getElementById('fCat');
  var fSeries = document.getElementById('fSeries');
  var fClass = document.getElementById('fClass');
  var elCards = document.getElementById('cards');
  var elTree = document.getElementById('tree');
  var elCount = document.getElementById('count');
  var btnCards = document.getElementById('vCards');
  var btnTree = document.getElementById('vTree');

  document.getElementById('stats').innerHTML =
    D.stats.categories + ' 类别 · ' + D.stats.classes + ' 型号 · ' +
    D.stats.cards + ' 张卡 · ' + D.stats.forms + ' 个形态　|　来源：' +
    '<a href="' + D.source.page + '" target="_blank">舰娘类别</a> · ' +
    '<a href="' + D.source.nav + '" target="_blank">舰娘导航模板</a>　生成于 ' + D.source.generatedAt;

  // ---- 下拉选项
  function fill(sel, values) {
    values.forEach(function (v) {
      var o = document.createElement('option');
      o.value = v; o.textContent = v; sel.appendChild(o);
    });
  }
  fill(fCat, D.categories.map(function (c) { return c.name; }));
  var seen = {}, seriesList = [], classList = [];
  D.categories.forEach(function (c) {
    c.classes.forEach(function (k) {
      if (!seen[k.name]) { seen[k.name] = 1; classList.push(k.name); }
      if (k.series && seriesList.indexOf(k.series) < 0) seriesList.push(k.series);
    });
  });
  fill(fSeries, seriesList);
  fill(fClass, classList);

  // ---- 过滤
  var state = { text: '', cat: '', series: '', cls: '', view: 'cards' };

  function matchForm(f) {
    if (state.cat && f.category !== state.cat) return false;
    if (state.series && f.series !== state.series) return false;
    if (state.cls && f.class !== state.cls) return false;
    if (!state.text) return true;
    var t = state.text.toLowerCase();
    return (f.name + ' ' + f.id + ' ' + f.no + ' ' + f.class + ' ' + f.series + ' ' + f.wikiPage + ' ' + f.category)
      .toLowerCase().indexOf(t) >= 0;
  }

  function pickCards() {
    var out = [];
    D.cards.forEach(function (card) {
      var hits = [];
      card.forms.forEach(function (f, i) { if (matchForm(f)) hits.push(i); });
      if (hits.length) out.push({ card: card, hits: hits });
    });
    return out;
  }

  // ---- 卡片视图
  function noimg() {
    var d = document.createElement('div');
    d.className = 'noimg'; d.textContent = '无头像';
    return d;
  }

  function renderCards(list) {
    elCards.innerHTML = '';
    var forms = 0;
    list.forEach(function (item) {
      forms += item.hits.length;
      var card = item.card;

      var el = document.createElement('div');
      el.className = 'card';
      var top = document.createElement('div');
      top.className = 'row';
      var meta = document.createElement('div');
      meta.className = 'meta';
      el.appendChild(top);
      el.appendChild(meta);

      function paint(i) {
        var f = card.forms[i];
        top.innerHTML = '';
        if (f.img) {
          var img = document.createElement('img');
          img.className = 'banner'; img.loading = 'lazy';
          img.src = f.img; img.alt = f.name; img.width = 160; img.height = 40;
          img.onerror = function () { img.replaceWith(noimg()); };
          top.appendChild(img);
        } else {
          top.appendChild(noimg());
        }
        var box = document.createElement('div');
        var nm = document.createElement('div');
        nm.className = 'name'; nm.textContent = f.name;
        var idEl = document.createElement('div');
        idEl.className = 'id'; idEl.textContent = 'id ' + f.id + ' · 图鉴号 ' + f.no;
        box.appendChild(nm); box.appendChild(idEl);
        top.appendChild(box);

        meta.innerHTML =
          '<span class="tag">' + f.category + '</span>' +
          '<span class="tag">' + f.series + '</span>' +
          '<span class="tag">' + f.class + '</span>' +
          '<a href="https://zh.kcwiki.cn/wiki/' + encodeURIComponent(f.wikiPage) +
          '" target="_blank">wiki</a>' +
          (f.img ? '' : '<span class="warn"> 无 160×40 头像</span>');
      }

      if (card.forms.length > 1) {
        var sel = document.createElement('select');
        card.forms.forEach(function (f, i) {
          var o = document.createElement('option');
          o.value = i;
          o.textContent = f.name + '　(' + f.id + ')' + (f.category ? ' · ' + f.category : '');
          sel.appendChild(o);
        });
        sel.value = item.hits[0];
        sel.addEventListener('change', function () { paint(+sel.value); });
        el.appendChild(sel);
      }

      paint(item.hits[0]);
      elCards.appendChild(el);
    });

    elCount.textContent = '匹配 ' + list.length + ' 张卡 / ' + forms + ' 个形态（共 ' +
      D.stats.cards + ' 卡 / ' + D.stats.forms + ' 形态）';
    if (!list.length) elCards.innerHTML = '<div class="empty">没有匹配结果</div>';
  }

  // ---- 类别树视图
  function renderTree(list) {
    var keep = {};
    list.forEach(function (it) {
      it.hits.forEach(function (i) { keep[it.card.forms[i].id] = 1; });
    });
    elTree.innerHTML = '';
    var forms = 0;
    D.categories.forEach(function (cat) {
      var bySeries = {};
      var catCount = 0;
      cat.classes.forEach(function (k) {
        D.cards.forEach(function (card) {
          card.forms.forEach(function (f) {
            if (f.category !== cat.name || f.class !== k.name || !keep[f.id]) return;
            catCount++; forms++;
            (bySeries[k.series] = bySeries[k.series] || {})[k.name] =
              (bySeries[k.series][k.name] || []).concat([f]);
          });
        });
      });
      if (!catCount) return;

      var d = document.createElement('details');
      var s = document.createElement('summary');
      s.textContent = cat.name + '（' + catCount + '）';
      d.appendChild(s);
      Object.keys(bySeries).forEach(function (ser) {
        var h = document.createElement('div');
        h.innerHTML = '<b>' + ser + '</b>';
        h.style.marginTop = '8px';
        d.appendChild(h);
        Object.keys(bySeries[ser]).forEach(function (cls) {
          var line = document.createElement('div');
          line.innerHTML = '<span class="tag">' + cls + '</span> ';
          bySeries[ser][cls].forEach(function (f) {
            var a = document.createElement('a');
            a.className = 'ship'; a.href = 'https://zh.kcwiki.cn/wiki/' + encodeURIComponent(f.wikiPage);
            a.target = '_blank';
            a.textContent = f.name;
            a.title = f.id + ' · ' + f.category + ' · ' + f.series + ' · ' + f.class;
            line.appendChild(a);
          });
          d.appendChild(line);
        });
      });
      elTree.appendChild(d);
    });
    elCount.textContent = '树视图：' + elTree.children.length + ' 个类别 / ' + forms + ' 个形态' +
      (elTree.children.length === 0 ? '（无匹配）' : '');
  }

  function render() {
    var list = pickCards();
    if (state.view === 'cards') { elCards.hidden = false; elTree.hidden = true; renderCards(list); }
    else { elCards.hidden = true; elTree.hidden = false; renderTree(list); }
  }

  q.addEventListener('input', function () { state.text = q.value.trim(); render(); });
  fCat.addEventListener('change', function () { state.cat = fCat.value; render(); });
  fSeries.addEventListener('change', function () { state.series = fSeries.value; render(); });
  fClass.addEventListener('change', function () { state.cls = fClass.value; render(); });
  btnCards.addEventListener('click', function () {
    state.view = 'cards'; btnCards.classList.add('on'); btnTree.classList.remove('on'); render();
  });
  btnTree.addEventListener('click', function () {
    state.view = 'tree'; btnTree.classList.add('on'); btnCards.classList.remove('on'); render();
  });

  render();
})();
