(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var DATA = null, cart = [], filter = 'all';
  var COLL = { girls: 'Girls Covers', premium: 'Premium Covers' };

  /* ---------- storage ---------- */
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- data helpers ---------- */
  function mObj(s) { return DATA.models.filter(function (x) { return x.slug === s; })[0]; }
  function modelName(s) { var m = mObj(s); return m ? m.name : s; }
  function key(p) { return p.model + '/' + p.id; }
  function findByKey(k) { var b = String(k).split('|')[0]; return DATA.products.filter(function (p) { return key(p) === b; })[0]; }
  function fitLabel(p, k) {
    var m = mObj(p.model);
    if (m && m.variants) { return m.variants[+(String(k).split('|')[1] || 0)] || m.variants[0]; }
    return modelName(p.model);
  }
  function money(n) { return DATA.currency + Math.round(n).toLocaleString('en-IN'); }
  function off(p) { return Math.round((1 - p.price / p.mrp) * 100); }
  function gstPct() { return Math.round(DATA.gstRate * 100); }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  /* ---------- images: images/<model-slug>/<cover-id>/<n>.jpg + common images at the end ---------- */
  function common() { return DATA.commonImages || []; }
  function total(p) { return p.imageCount + common().length; }
  function imgPath(p, n) { return n > p.imageCount ? common()[n - p.imageCount - 1] : 'images/' + p.model + '/' + p.id + '/' + n + '.jpg'; }
  function imgTag(p, n, alt) {
    var path = imgPath(p, n);
    return '<img src="' + ((window.EMBED && window.EMBED[path]) || path) + '" alt="' + alt + '" data-path="' + path + '" loading="lazy" onerror="window.imgFail(this)">';
  }
  window.imgFail = function (img) {
    var d = document.createElement('div');
    d.className = 'ph';
    d.innerHTML = '<b>📷</b><span>Add this image to your folder:</span><code>' + img.getAttribute('data-path') + '</code>';
    img.replaceWith(d);
  };

  /* ---------- filters, nav & tabs ---------- */
  function match(p) {
    return filter === 'all' || (filter === 'girls' && p.category === 'girls') ||
      (filter === 'premium' && p.tier === 'premium') || p.model === filter;
  }
  function title(f) { return f === 'all' ? 'All covers' : COLL[f] || modelName(f) + ' covers'; }
  function items() {
    var a = [['all', 'All', 'shop'], ['girls', 'Girls Covers', 'collection/girls'], ['premium', 'Premium Covers', 'collection/premium']];
    DATA.models.forEach(function (m) { a.push([m.slug, m.name, 'model/' + m.slug]); });
    return a;
  }
  function buildNav() {
    var it = items();
    $('#nav').innerHTML = it.map(function (x) { return '<a href="#' + x[2] + '" data-m="' + x[0] + '">' + x[1] + '</a>'; }).join('');
    $('#tabs').innerHTML = it.map(function (x) { return '<button class="tab" data-m="' + x[0] + '" data-h="' + x[2] + '">' + x[1] + '</button>'; }).join('');
    $('#footLinks').innerHTML = it.slice(1).map(function (x) { return '<li><a href="#' + x[2] + '">' + x[1] + '</a></li>'; }).join('');
    $('#tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (b) location.hash = b.dataset.h;
    });
  }
  function markActive() {
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('on', t.dataset.m === filter); });
    document.querySelectorAll('.nav a').forEach(function (a) { a.classList.toggle('on', a.dataset.m === filter); });
  }

  /* ---------- product grid ---------- */
  function cardHTML(p) {
    var prem = p.tier === 'premium', badge = prem ? 'Premium' : p.tag;
    return '<article class="card" data-k="' + key(p) + '" tabindex="0" role="link" aria-label="' + modelName(p.model) + ' ' + p.name + '">' +
      '<div class="thumb">' + (badge ? '<span class="badge' + (prem ? ' prem' : '') + '">' + badge + '</span>' : '') + imgTag(p, 1, p.name) + '</div>' +
      '<div class="info"><small>' + modelName(p.model) + '</small><h3>' + p.name + '</h3>' +
      '<div class="prices"><strong>' + money(p.price) + '</strong><s>' + money(p.mrp) + '</s><em>' + off(p) + '% off</em></div>' +
      '<span class="gst">+ ' + gstPct() + '% GST</span>' +
      '<button class="add" data-add="' + key(p) + '">' + (mObj(p.model).variants ? 'Choose size' : 'Add to cart') + '</button></div></article>';
  }
  function renderGrid() {
    var list = DATA.products.filter(match);
    $('#shopTitle').textContent = title(filter);
    $('#grid').innerHTML = list.length ? list.map(cardHTML).join('') : '<div class="empty" style="grid-column:1/-1">No covers here yet.</div>';
    markActive();
  }
  function bindGrid(el) {
    el.addEventListener('click', function (e) {
      var add = e.target.closest('[data-add]');
      if (add) {
        e.stopPropagation();
        var pp = findByKey(add.dataset.add);
        if (mObj(pp.model).variants) location.hash = 'product/' + add.dataset.add; else addToCart(add.dataset.add, 1);
        return;
      }
      var c = e.target.closest('.card'); if (c) location.hash = 'product/' + c.dataset.k;
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.classList.contains('card')) location.hash = 'product/' + e.target.dataset.k;
    });
  }

  /* ---------- product detail ---------- */
  function renderDetail(p) {
    var qty = 1, thumbs = '', i, vi = 0, mo = mObj(p.model), n = total(p);
    for (i = 1; i <= n; i++) thumbs += '<button data-n="' + i + '" class="' + (i === 1 ? 'on' : '') + '" aria-label="Image ' + i + '">' + imgTag(p, i, p.name + ' ' + i) + '</button>';
    var others = DATA.products.filter(function (x) { return x.model === p.model && x.id !== p.id; });
    var prem = p.tier === 'premium', d = $('#detail');
    d.innerHTML =
      '<p class="crumbs"><a href="#shop">Shop</a> / <a href="#model/' + p.model + '">' + modelName(p.model) + '</a> / ' + p.name + '</p>' +
      '<div class="d-grid"><div><div class="main-img" id="mainImg">' + imgTag(p, 1, p.name) + '</div><div class="thumbs" id="thumbs">' + thumbs + '</div></div>' +
      '<div class="d-info"><small>' + modelName(p.model) + (prem ? ' · Premium' : p.tag ? ' · ' + p.tag : '') + '</small><h2>' + p.name + '</h2>' +
      '<div class="prices"><strong>' + money(p.price) + '</strong><s>' + money(p.mrp) + '</s><em>' + off(p) + '% off</em><span class="gst">+ ' + gstPct() + '% GST</span></div>' +
      '<p>' + p.desc + '</p>' +
      (mo.variants ? '<div class="sizes" id="sizes"><small>Select your phone</small>' + mo.variants.map(function (v, j) { return '<button class="chip' + (j === 0 ? ' on' : '') + '" data-v="' + j + '">' + v + '</button>'; }).join('') + '</div>' : '') +
      '<ul class="specs"><li><span>Fits</span><b id="fitTxt">' + fitLabel(p, key(p)) + '</b></li><li><span>Material</span>' + p.material + '</li><li><span>MagSafe</span>' + (p.magsafe ? 'Compatible' : 'Not included') + '</li><li><span>Type</span>' + (prem ? 'Premium cover' : 'Regular cover') + '</li></ul>' +
      '<div class="qty-row"><div class="qty"><button id="qm" aria-label="Decrease">−</button><span id="qv">1</span><button id="qp" aria-label="Increase">+</button></div>' +
      '<button class="btn blue" id="dAdd">Add to cart</button><button class="btn line" id="dBuy">Buy now</button></div>' +
      '<p class="offer">Buy ' + DATA.freeDeliveryAt + ' or more covers and get FREE delivery 🚚</p></div></div>' +
      '<div class="more"><h3>More for ' + modelName(p.model) + '</h3><div class="grid" id="moreGrid">' + others.map(cardHTML).join('') + '</div></div>';
    d.querySelector('#thumbs').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      d.querySelectorAll('#thumbs button').forEach(function (x) { x.classList.toggle('on', x === b); });
      $('#mainImg').innerHTML = imgTag(p, +b.dataset.n, p.name + ' ' + b.dataset.n);
    });
    var sz = d.querySelector('#sizes');
    if (sz) sz.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      vi = +b.dataset.v;
      sz.querySelectorAll('.chip').forEach(function (x) { x.classList.toggle('on', x === b); });
      $('#fitTxt').textContent = mo.variants[vi];
    });
    function k2() { return key(p) + (mo.variants ? '|' + vi : ''); }
    $('#qm').onclick = function () { qty = Math.max(1, qty - 1); $('#qv').textContent = qty; };
    $('#qp').onclick = function () { qty = Math.min(10, qty + 1); $('#qv').textContent = qty; };
    $('#dAdd').onclick = function () { addToCart(k2(), qty); };
    $('#dBuy').onclick = function () { addToCart(k2(), qty, true); };
    bindGrid($('#moreGrid'));
  }

  /* ---------- routing ---------- */
  function route() {
    var h = location.hash.replace('#', ''), parts = h.split('/');
    if (parts[0] === 'product' && parts.length === 3) {
      var p = findByKey(parts[1] + '/' + parts[2]);
      if (p) {
        $('#hero').hidden = true; $('#shop').hidden = true; $('#detail').hidden = false;
        renderDetail(p); document.title = modelName(p.model) + ' ' + p.name + ' – Shellcase';
        window.scrollTo(0, 0); return;
      }
    }
    filter = (parts[0] === 'model' || parts[0] === 'collection') && parts[1] ? parts[1] : 'all';
    $('#hero').hidden = false; $('#shop').hidden = false; $('#detail').hidden = true;
    document.title = 'Shellcase – Premium iPhone Back Covers under ₹199';
    renderGrid();
    if (parts[0] === 'model' || parts[0] === 'collection' || h === 'shop') $('#shop').scrollIntoView();
    else if (h === '') window.scrollTo(0, 0);
  }

  /* ---------- cart ---------- */
  function totals() {
    var count = 0, sub = 0;
    cart.forEach(function (l) { var p = findByKey(l.k); if (p) { count += l.q; sub += l.q * p.price; } });
    var gst = Math.round(sub * DATA.gstRate);
    var delivery = count === 0 || count >= DATA.freeDeliveryAt ? 0 : DATA.deliveryFee;
    return { count: count, sub: sub, gst: gst, delivery: delivery, total: sub + gst + delivery };
  }
  function addToCart(k, q, openNow) {
    var l = cart.filter(function (x) { return x.k === k; })[0];
    if (l) l.q = Math.min(20, l.q + q); else cart.push({ k: k, q: q });
    save('sc_cart', cart); renderCart();
    var p = findByKey(k), t = totals(), need = DATA.freeDeliveryAt - t.count;
    if (openNow) { openCart(); return; }
    toast(p.name + ' added' + (need > 0 ? ' · add ' + need + ' more for FREE delivery' : ' · FREE delivery unlocked!'));
  }
  function renderCart() {
    cart = cart.filter(function (l) { return findByKey(l.k); });
    var t = totals(), need = DATA.freeDeliveryAt - t.count;
    $('#cartCount').textContent = t.count;
    $('#ship').innerHTML = (t.count === 0 ? 'Buy ' + DATA.freeDeliveryAt + ' covers and get <b>FREE delivery</b> 🚚' :
      need > 0 ? 'Add <b>' + need + ' more cover' + (need > 1 ? 's' : '') + '</b> for FREE delivery 🚚' : '<b>🎉 FREE delivery unlocked!</b>') +
      '<div class="bar"><i style="width:' + Math.min(100, t.count / DATA.freeDeliveryAt * 100) + '%"></i></div>';
    if (!cart.length) {
      $('#cartItems').innerHTML = '<div class="empty">Your cart is empty.<br>Pick a cover to get started.</div>';
      $('#cartFoot').innerHTML = '<a class="btn blue" href="#shop" id="contShop">Browse covers</a>';
      $('#contShop').onclick = closeCart; return;
    }
    $('#cartItems').innerHTML = cart.map(function (l) {
      var p = findByKey(l.k);
      return '<div class="line"><div class="th">' + imgTag(p, 1, p.name) + '</div><div><h4>' + p.name + '</h4><small>' + fitLabel(p, l.k) + ' · ' + money(p.price) + '</small>' +
        '<div class="qty"><button data-d="-1" data-k="' + l.k + '" aria-label="Decrease">−</button><span>' + l.q + '</span><button data-d="1" data-k="' + l.k + '" aria-label="Increase">+</button></div></div>' +
        '<div style="text-align:right"><b>' + money(p.price * l.q) + '</b><br><button class="rm" data-rm="' + l.k + '">Remove</button></div></div>';
    }).join('');
    $('#cartFoot').innerHTML =
      '<div class="row"><span>Subtotal</span><span>' + money(t.sub) + '</span></div>' +
      '<div class="row"><span>GST (' + gstPct() + '%)</span><span>' + money(t.gst) + '</span></div>' +
      '<div class="row"><span>Delivery</span><span>' + (t.delivery ? money(t.delivery) : '<b style="color:var(--ok)">FREE</b>') + '</span></div>' +
      '<div class="row t"><span>Total</span><span>' + money(t.total) + '</span></div><button class="btn blue" id="checkout">Place order (Cash on delivery)</button>';
    $('#checkout').onclick = checkout;
  }
  function openCart() { $('#drawer').classList.add('open'); $('#drawer').setAttribute('aria-hidden', 'false'); $('#overlay').hidden = false; }
  function closeCart() { $('#drawer').classList.remove('open'); $('#drawer').setAttribute('aria-hidden', 'true'); $('#overlay').hidden = true; }
  function checkout() {
    var t = totals(), id = 'SC-' + Math.floor(100000 + Math.random() * 900000);
    var orders = load('sc_orders', {}); orders[id] = { at: Date.now(), total: t.total, count: t.count };
    save('sc_orders', orders); cart = []; save('sc_cart', cart); renderCart(); closeCart();
    toast('Order ' + id + ' placed! Use Track Order to follow it.');
  }

  /* ---------- track order (demo timeline) ---------- */
  function track(id) {
    var o = load('sc_orders', {})[id.trim().toUpperCase()], r = $('#trackResult');
    if (!o) { r.innerHTML = '<p>No order found for that ID. Check the ID and try again.</p>'; return; }
    var mins = (Date.now() - o.at) / 60000, steps = ['Order placed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered'], at = [0, 1, 3, 6, 10];
    r.innerHTML = '<p><b>' + id.trim().toUpperCase() + '</b>: ' + o.count + ' cover' + (o.count > 1 ? 's' : '') + ', ' + money(o.total) + '</p>' +
      steps.map(function (s, i) { return '<div class="step' + (mins >= at[i] ? ' done' : '') + '"><i></i>' + s + '</div>'; }).join('') +
      '<p style="margin-top:8px;font-size:.8rem">Demo tracking: progress advances every few minutes.</p>';
  }

  /* ---------- init ---------- */
  function bindUI() {
    $('#cartBtn').onclick = openCart; $('#closeCart').onclick = closeCart; $('#overlay').onclick = closeCart;
    $('#cartItems').addEventListener('click', function (e) {
      var d = e.target.closest('[data-d]'), rm = e.target.closest('[data-rm]');
      if (d) { var l = cart.filter(function (x) { return x.k === d.dataset.k; })[0]; l.q += +d.dataset.d; if (l.q < 1) cart.splice(cart.indexOf(l), 1); }
      if (rm) cart = cart.filter(function (x) { return x.k !== rm.dataset.rm; });
      if (d || rm) { save('sc_cart', cart); renderCart(); }
    });
    function openTrack(e) { if (e) e.preventDefault(); $('#trackModal').hidden = false; $('#trackInput').focus(); }
    $('#trackBtn').onclick = openTrack; $('#footTrack').onclick = openTrack;
    $('#closeTrack').onclick = function () { $('#trackModal').hidden = true; };
    $('#trackModal').addEventListener('click', function (e) { if (e.target.id === 'trackModal') e.target.hidden = true; });
    $('#trackForm').onsubmit = function (e) { e.preventDefault(); track($('#trackInput').value); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeCart(); $('#trackModal').hidden = true; } });
    bindGrid($('#grid'));
    window.addEventListener('hashchange', route);
  }

  fetch('products.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    DATA = d; cart = load('sc_cart', []);
    buildNav(); bindUI(); renderCart(); route();
  }).catch(function () {
    $('#grid').innerHTML = '<div class="empty" style="grid-column:1/-1">Could not load products.json. Open this site through a local server (for example <code>python -m http.server</code>) or GitHub Pages instead of double-clicking index.html.</div>';
  });
})();
