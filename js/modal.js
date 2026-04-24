// Product modal + cart interactions — Mellumine (boréal) themed
(function() {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = {
    overlay: null, title: null, badge: null, desc: null, price: null,
    specs: null, img: null, qtyVal: null, btnCart: null, cartBadge: null, cartCount: null
  };

  const CART_BTN_IDLE = 'linear-gradient(135deg,#4060a0,#2040a0)';
  const CART_BTN_DONE = 'linear-gradient(135deg,#6080c0,#3060a0)';
  const CART_BTN_POOR = 'linear-gradient(135deg,#555,#333)';
  const CONFETTI_COLS = ['#78dcff', '#c090ff', '#ffd760', '#60ffb0', '#e0d0ff'];

  function refreshCartButton() {
    const p = Game.activePlushie;
    if (!p || !el.btnCart) return;
    const unit = Game.gemPrice ? Game.gemPrice(p) : 0;
    const total = unit * Game.currentQty;
    const canAfford = (Game.gemCount || 0) >= total;
    el.btnCart.disabled = !canAfford;
    el.btnCart.style.background = canAfford ? CART_BTN_IDLE : CART_BTN_POOR;
    el.btnCart.style.cursor = canAfford ? 'pointer' : 'not-allowed';
    el.btnCart.textContent = canAfford
      ? `🛒 Acheter (${total} 💎)`
      : `💎 ${total} requis — il t'en manque ${total - Game.gemCount}`;
  }

  Game.initModal = function() {
    el.overlay = $('overlay');
    el.title = $('modal-title');
    el.badge = $('modal-badge');
    el.desc = $('modal-desc');
    el.price = $('modal-price');
    el.specs = $('modal-specs');
    el.img = $('modal-img');
    el.qtyVal = $('qty-val');
    el.btnCart = $('btn-cart');
    el.cartBadge = $('cart-badge');
    el.cartCount = $('cart-count');

    el.overlay.addEventListener('click', function(e) {
      if (e.target === el.overlay) Game.closeModal();
    });

    // Wire up buttons (replaces inline onclick in HTML)
    const modalClose = $('modal-close');
    if (modalClose) modalClose.addEventListener('click', function() { Game.closeModal(); });

    const qtyBtns = el.overlay.querySelectorAll('.qty-btn');
    if (qtyBtns[0]) qtyBtns[0].addEventListener('click', function() { Game.changeQty(-1); });
    if (qtyBtns[1]) qtyBtns[1].addEventListener('click', function() { Game.changeQty(1); });

    if (el.btnCart) el.btnCart.addEventListener('click', function() { Game.addToCart(); });
  };

  function renderSpecs(specs) {
    el.specs.textContent = '';
    specs.forEach(s => {
      const div = document.createElement('div');
      div.className = 'spec';
      const lbl = document.createElement('div');
      lbl.className = 'spec-label'; lbl.textContent = s.l;
      const val = document.createElement('div');
      val.className = 'spec-val'; val.textContent = s.v;
      div.appendChild(lbl); div.appendChild(val);
      el.specs.appendChild(div);
    });
  }

  Game.openModal = function(p) {
    Game.activePlushie = p;
    el.title.textContent = p.name;
    el.badge.textContent = p.badge;
    el.desc.textContent = p.desc;
    const gemCost = Game.gemPrice ? Game.gemPrice(p) : 0;
    el.price.textContent = `${gemCost} 💎`;
    el.img.src = p.img;
    renderSpecs(p.specs);

    Game.currentQty = 1;
    el.qtyVal.textContent = '1';
    refreshCartButton();

    if (Game.spawnParticles) Game.spawnParticles(p.x, p.y - 70, p.glowCol.replace(/[\d.]+\)$/, '0.9)'));
    if (Game.playSound) Game.playSound('chime');
    el.overlay.classList.add('on');
  };

  Game.closeModal = function() {
    el.overlay.classList.remove('on');
    Game.activePlushie = null;
  };

  Game.changeQty = function(d) {
    Game.currentQty = Math.max(1, Math.min(10, Game.currentQty + d));
    el.qtyVal.textContent = Game.currentQty;
    refreshCartButton();
  };

  Game.addToCart = function() {
    const p = Game.activePlushie;
    if (!p) return;
    const unit = Game.gemPrice ? Game.gemPrice(p) : 0;
    const total = unit * Game.currentQty;
    if (!Game.spendGems || !Game.spendGems(total)) {
      refreshCartButton();
      return;
    }

    Game.cartCount += Game.currentQty;
    el.cartBadge.style.display = 'block';
    el.cartCount.textContent = Game.cartCount;

    if (Game.addPlushieToInventory) Game.addPlushieToInventory(p.id, Game.currentQty);
    if (Game.recordPurchase) Game.recordPurchase(Game.currentQty);

    el.btnCart.textContent = `✓ ${Game.currentQty > 1 ? Game.currentQty + '× ' : ''}Acheté !`;
    el.btnCart.style.background = CART_BTN_DONE;
    if (Game.playSound) Game.playSound('cart');

    // Constellation star + Aria on purchase
    if (typeof Game.lightConstellationStar === 'function') Game.lightConstellationStar();
    if (typeof Game.triggerAriaEmotion === 'function') Game.triggerAriaEmotion('happy');

    setTimeout(() => {
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          if (Game.spawnParticles) {
            Game.spawnParticles(
              150 + Math.random() * 500, Game.H / 2,
              CONFETTI_COLS[i % CONFETTI_COLS.length]
            );
          }
        }, i * 120);
      }
      setTimeout(Game.closeModal, 900);
    }, 300);
  };

  // Mellumine additions — compat helpers
  Game.CART_BTN_IDLE = CART_BTN_IDLE;
  Game.CART_BTN_DONE = CART_BTN_DONE;
  Game.getPriceGradient = () => 'linear-gradient(135deg,#78dcff,#60a0ff)';

  Game.spawnConfetti = function(container) {
    if (!container) return;
    for (let i = 0; i < 40; i++) {
      const el = document.createElement('div');
      el.style.cssText =
        'position:absolute;pointer-events:none;border-radius:2px;' +
        'width:' + (4 + Math.random() * 6) + 'px;' +
        'height:' + (4 + Math.random() * 6) + 'px;' +
        'background:' + CONFETTI_COLS[Math.floor(Math.random() * CONFETTI_COLS.length)] + ';' +
        'left:' + (Math.random() * 100) + '%;top:40%;opacity:1;' +
        'transition:transform 1.2s ease-out,opacity 1.2s ease-out;';
      container.appendChild(el);
      requestAnimationFrame(() => {
        el.style.transform = 'translate(' + ((Math.random()-0.5)*300) + 'px,' + (-(100+Math.random()*200)) + 'px) rotate(' + (Math.random()*720-360) + 'deg)';
        el.style.opacity = '0';
      });
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1500);
    }
  };
})();
