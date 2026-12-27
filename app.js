/* فاتورة — فاتورة عربية تعمل بالكامل على الجهاز.
   الكود مكتوب من جديد لواجهة عربية؛ فكرة المنتج والمنطق الأساسى (بنود + ضريبة + إجمالى + حفظ محلى + طباعة)
   مستوحاة من sunergos-ro/invoice-generator (MIT) — التفاصيل والترخيص فى NOTICE وlicenses.html. */
(function () {
  'use strict';

  var KEY = 'fatoora-v1';
  var MAX_ROWS = 14;                 // أقصى عدد بنود يطلع فى صفحة A4 واحدة
  var CURRENCIES = { EGP: 'ج.م', SAR: 'ر.س', AED: 'د.إ', USD: '$' };

  var AR = '٠١٢٣٤٥٦٧٨٩';
  function toAr(s) { return String(s).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function toLatin(s) {
    return String(s).replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); })
                    .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); });
  }
  function num(v) {
    var s = toLatin(v).replace(/[^\d.\-]/g, '');
    var f = parseFloat(s);
    return isFinite(f) ? f : 0;
  }
  function money(n) {
    return (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function today() {
    var d = new Date();
    return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
  }
  function normDate(v) {
    var s = toLatin(v).trim().replace(/[.\-]/g, '/');
    var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (!m) return null;
    var y = m[3].length === 2 ? '20' + m[3] : m[3];
    return ('0' + m[1]).slice(-2) + '/' + ('0' + m[2]).slice(-2) + '/' + y;
  }

  var $ = function (id) { return document.getElementById(id); };

  var state = {
    biz: { name: '', phone: '', tax: '', addr: '' },
    cli: { name: '', phone: '', tax: '', addr: '' },
    inv: { no: '1', date: today(), due: '', notes: '', discount: '0', vatRate: '14', cur: 'EGP' },
    items: [{ desc: '', qty: '1', price: '' }]
  };

  /* ── تخزين محلى ── */
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* تجاهل */ }
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (s && s.inv && Array.isArray(s.items)) state = s;
    } catch (e) { /* تجاهل */ }
  }

  /* ── الحسابات ── */
  function totals() {
    var sub = 0;
    state.items.forEach(function (it) {
      sub += num(it.qty) * num(it.price);
    });
    var disc = Math.min(num(state.inv.discount), sub);
    var base = sub - disc;
    var rate = num(state.inv.vatRate);
    var vat = base * rate / 100;
    return { sub: sub, disc: disc, base: base, rate: rate, vat: vat, total: base + vat };
  }

  /* ── بناء الورقة (أرقام لاتينية دائمًا داخل الفاتورة) ── */
  // free text: Latin digits + LTR isolation around number runs so 90×210 keeps its order
  function txt(v) {
    var t = toLatin(String(v == null ? '' : v));
    return t.replace(/[0-9]+(?:[.,:\/×xX*+\-][0-9]+)*/g, function (m) {
      return '\u2066' + m + '\u2069';
    });
  }

  function bdi(text) {
    var b = document.createElement('bdi');
    b.setAttribute('dir', 'ltr');
    b.textContent = text;
    return b;
  }

  function ln(prefix, value) {
    var p = document.createElement('p');
    p.className = 'ln';
    p.appendChild(document.createTextNode(prefix));
    p.appendChild(bdi(value));
    return p;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function buildSheet() {
    var t = totals();
    var cur = CURRENCIES[state.inv.cur] || 'ج.م';
    var sheet = el('div', 'sheet');

    var head = el('div', 'doc-head');
    var biz = el('div', 'biz');
    biz.appendChild(el('p', 'nm', txt(state.biz.name || 'اسم المنشأة')));
    if (state.biz.phone) biz.appendChild(ln('ت: ', toLatin(state.biz.phone)));
    if (state.biz.addr) biz.appendChild(el('p', 'ln', txt(state.biz.addr)));
    if (state.biz.tax) biz.appendChild(ln('الرقم الضريبى: ', toLatin(state.biz.tax)));
    var id = el('div', 'doc-id');
    id.appendChild(el('p', 'ttl', 'فاتورة'));
    id.appendChild(row('رقم الفاتورة', '#' + toLatin(state.inv.no || '1')));
    id.appendChild(row('التاريخ', normDate(state.inv.date) || toLatin(state.inv.date)));
    if (state.inv.due) id.appendChild(row('الاستحقاق', normDate(state.inv.due) || toLatin(state.inv.due)));
    head.appendChild(biz); head.appendChild(id);
    sheet.appendChild(head);

    var parties = el('div', 'parties');
    var p = el('div', 'party');
    p.appendChild(el('p', 'cap', 'فاتورة إلى'));
    p.appendChild(el('p', 'nm', txt(state.cli.name || 'اسم العميل')));
    if (state.cli.phone) p.appendChild(ln('ت: ', toLatin(state.cli.phone)));
    if (state.cli.addr) p.appendChild(el('p', 'ln', txt(state.cli.addr)));
    if (state.cli.tax) p.appendChild(ln('الرقم الضريبى: ', toLatin(state.cli.tax)));
    parties.appendChild(p);
    sheet.appendChild(parties);

    var table = el('table');
    var thead = el('thead');
    var hr = el('tr');
    ['البيان', 'الكمية', 'سعر الوحدة', 'الإجمالى'].forEach(function (h, i) {
      var th = el('th', i ? 'num' : '', h);
      hr.appendChild(th);
    });
    thead.appendChild(hr); table.appendChild(thead);

    var tbody = el('tbody');
    var shown = 0;
    state.items.forEach(function (it) {
      var q = num(it.qty), pr = num(it.price);
      if (!it.desc && !pr) return;
      shown++;
      var tr = el('tr');
      tr.appendChild(el('td', 'desc', txt(it.desc || '—')));
      tr.appendChild(el('td', 'num', String(q)));
      tr.appendChild(el('td', 'num', money(pr)));
      tr.appendChild(el('td', 'num', money(q * pr)));
      tbody.appendChild(tr);
    });
    if (!shown) {
      var tr0 = el('tr');
      var td0 = el('td', 'desc', 'لا بنود بعد');
      td0.colSpan = 4;
      tr0.appendChild(td0);
      tbody.appendChild(tr0);
    }
    table.appendChild(tbody);
    sheet.appendChild(table);

    var sum = el('div', 'sum');
    var st = el('table');
    st.appendChild(sumRow('المجموع الفرعى (' + cur + ')', money(t.sub)));
    if (t.disc > 0) st.appendChild(sumRow('الخصم (' + cur + ')', '−' + money(t.disc)));
    st.appendChild(sumRow('الضريبة ' + t.rate + '٪ (' + cur + ')', money(t.vat)));
    var grand = sumRow('الإجمالى (' + cur + ')', money(t.total));
    grand.className = 'grand';
    st.appendChild(grand);
    sum.appendChild(st);
    sheet.appendChild(sum);

    var note = el('div', 'note');
    if (state.inv.notes) note.appendChild(el('p', '', txt(state.inv.notes)));
    var sign = el('div', 'sign');
    sign.appendChild(signBox('توقيع البائع'));
    sign.appendChild(signBox('توقيع المستلم'));
    note.appendChild(sign);
    sheet.appendChild(note);

    var foot = el('div', 'foot');
    foot.appendChild(document.createTextNode('شكرًا لتعاملكم · فاتورة رقم '));
    foot.appendChild(bdi(toLatin(state.inv.no || '1')));
    sheet.appendChild(foot);

    return { sheet: sheet, rows: shown, totals: t };
  }

  function row(k, v) {
    var p = el('p', 'row');
    p.appendChild(document.createTextNode(k + ': '));
    var b = el('b');
    b.appendChild(bdi(v));
    p.appendChild(b);
    return p;
  }
  function sumRow(k, v) {
    var tr = el('tr');
    tr.appendChild(el('td', 'k', k));
    tr.appendChild(el('td', 'v', v));
    return tr;
  }
  function signBox(cap) {
    var d = el('div', 'box');
    d.appendChild(el('div', 'line'));
    d.appendChild(el('span', '', cap));
    return d;
  }

  /* ── المعاينة ── */
  var stage = $('stage');
  function renderPreview() {
    var built = buildSheet();
    stage.innerHTML = '';
    var holder = el('div', 'holder');
    holder.style.transformOrigin = 'top center';
    holder.appendChild(built.sheet);
    stage.appendChild(holder);
    fitStage(holder);

    var t = built.totals;
    $('miniTotals').textContent = 'الإجمالى: ' + toAr(money(t.total)) + ' ' + (CURRENCIES[state.inv.cur] || 'ج.م');

    var over = built.rows > MAX_ROWS;
    var hint = $('storeHint');
    if (over) {
      hint.textContent = 'الفاتورة فيها ' + toAr(built.rows) + ' بند — هتطلع على أكتر من صفحة A٤، والتوقيعات هتنزل على الصفحة الأخيرة. راجع المعاينة قبل الطباعة.';
      hint.style.color = '#9A3412';
    } else {
      hint.textContent = 'بياناتك محفوظة على جهازك فقط.';
      hint.style.color = '';
    }
  }
  function fitStage(holder) {
    var sheetPx = 210 * 96 / 25.4;                 // 210mm بالبكسل
    var avail = stage.clientWidth - 20;
    var scale = Math.min(1, avail / sheetPx);
    holder.style.transform = 'scale(' + scale + ')';
    holder.style.height = (297 * 96 / 25.4 * scale) + 'px';
    holder.style.width = sheetPx + 'px';
  }

  /* ── الحقول ── */
  function bind(id, get, set, opts) {
    var e = $(id);
    if (!e) return;
    e.addEventListener('input', function () {
      set(e.value);
      save();
      renderPreview();
    });
    if (opts && opts.blur) {
      e.addEventListener('blur', function () {
        var v = opts.blur(e.value);
        if (v != null) { e.value = v; set(v); save(); renderPreview(); }
      });
    }
  }

  function fillFields() {
    $('bizName').value = state.biz.name; $('bizPhone').value = state.biz.phone;
    $('bizTax').value = state.biz.tax; $('bizAddr').value = state.biz.addr;
    $('cliName').value = state.cli.name; $('cliPhone').value = state.cli.phone;
    $('cliTax').value = state.cli.tax; $('cliAddr').value = state.cli.addr;
    $('invNo').value = toAr(state.inv.no);
    $('invDate').value = toAr(state.inv.date || '');
    $('invDue').value = toAr(state.inv.due || '');
    $('discount').value = toAr(state.inv.discount);
    $('vatRate').value = toAr(state.inv.vatRate);
    $('notes').value = state.inv.notes;
    var cs = $('invCur'); if (cs) cs.value = state.inv.cur || 'EGP';
  }

  /* ── البنود ── */
  function renderItems() {
    var box = $('items');
    box.innerHTML = '';
    state.items.forEach(function (it, i) {
      var rowEl = el('div', 'item');
      var desc = document.createElement('input');
      desc.type = 'text'; desc.className = 'desc'; desc.placeholder = 'وصف البند';
      desc.value = it.desc;
      var qty = document.createElement('input');
      qty.type = 'text'; qty.className = 'qty'; qty.inputMode = 'decimal'; qty.value = toAr(it.qty);
      qty.setAttribute('aria-label', 'الكمية');
      var price = document.createElement('input');
      price.type = 'text'; price.className = 'price'; price.inputMode = 'decimal';
      price.value = it.price === '' ? '' : toAr(it.price);
      price.setAttribute('aria-label', 'سعر الوحدة');
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'del'; del.textContent = '×';
      del.setAttribute('aria-label', 'حذف البند');

      desc.addEventListener('input', function () { it.desc = desc.value; save(); renderPreview(); });
      qty.addEventListener('input', function () { it.qty = toLatin(qty.value); save(); renderPreview(); });
      price.addEventListener('input', function () { it.price = toLatin(price.value); save(); renderPreview(); });
      del.addEventListener('click', function () {
        if (state.items.length === 1) { state.items[0] = { desc: '', qty: '1', price: '' }; }
        else { state.items.splice(i, 1); }
        save(); renderItems(); renderPreview();
      });

      rowEl.appendChild(desc); rowEl.appendChild(qty); rowEl.appendChild(price); rowEl.appendChild(del);
      box.appendChild(rowEl);
    });
  }

  /* ── الطباعة ── */
  function renderPrint() {
    var area = $('printArea');
    area.innerHTML = '';
    area.appendChild(buildSheet().sheet);
  }

  /* ── الأزرار ── */
  function nextNumber() {
    var n = parseInt(toLatin(state.inv.no), 10);
    return String(isFinite(n) ? n + 1 : 1);
  }

  function init() {
    load();
    fillFields();
    renderItems();
    renderPreview();

    bind('bizName', null, function (v) { state.biz.name = v; });
    bind('bizPhone', null, function (v) { state.biz.phone = v; });
    bind('bizTax', null, function (v) { state.biz.tax = v; });
    bind('bizAddr', null, function (v) { state.biz.addr = v; });
    bind('cliName', null, function (v) { state.cli.name = v; });
    bind('cliPhone', null, function (v) { state.cli.phone = v; });
    bind('cliTax', null, function (v) { state.cli.tax = v; });
    bind('cliAddr', null, function (v) { state.cli.addr = v; });
    bind('invNo', null, function (v) { state.inv.no = toLatin(v); });
    bind('notes', null, function (v) { state.inv.notes = v; });
    var curSel = $('invCur');
    if (curSel) {
      curSel.value = state.inv.cur || 'EGP';
      curSel.addEventListener('change', function () { state.inv.cur = curSel.value; save(); renderPreview(); });
    }
    bind('discount', null, function (v) { state.inv.discount = toLatin(v) || '0'; });
    bind('vatRate', null, function (v) { state.inv.vatRate = toLatin(v) || '0'; });
    bind('invDate', null, function (v) { state.inv.date = toLatin(v); },
      { blur: function (v) { var d = normDate(v); return d ? toAr(d) : null; } });
    bind('invDue', null, function (v) { state.inv.due = toLatin(v); },
      { blur: function (v) { if (!v.trim()) return ''; var d = normDate(v); return d ? toAr(d) : null; } });

    $('addItem').addEventListener('click', function () {
      state.items.push({ desc: '', qty: '1', price: '' });
      save(); renderItems(); renderPreview();
      var inputs = $('items').querySelectorAll('.desc');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });

    $('printBtn').addEventListener('click', function () { window.print(); });

    $('newBtn').addEventListener('click', function () {
      state.items = [{ desc: '', qty: '1', price: '' }];
      state.inv.no = nextNumber();
      state.inv.date = today();
      state.inv.due = '';
      state.inv.notes = '';
      state.inv.discount = '0';
      save(); fillFields(); renderItems(); renderPreview();
      $('cliName').focus();
    });

    $('clearBtn').addEventListener('click', function () {
      if (!window.confirm('هتمسح كل البيانات المحفوظة على الجهاز. متأكد؟')) return;
      try { localStorage.removeItem(KEY); } catch (e) { /* تجاهل */ }
      state = {
        biz: { name: '', phone: '', tax: '', addr: '' },
        cli: { name: '', phone: '', tax: '', addr: '' },
        inv: { no: '1', date: today(), due: '', notes: '', discount: '0', vatRate: '14', cur: 'EGP' },
        items: [{ desc: '', qty: '1', price: '' }]
      };
      fillFields(); renderItems(); renderPreview();
    });

    window.addEventListener('beforeprint', renderPrint);
    window.addEventListener('resize', function () {
      var h = stage.firstChild;
      if (h) fitStage(h);
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* تجاهل */ });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
