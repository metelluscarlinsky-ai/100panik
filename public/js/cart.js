// 100PANIK - Panier (Cart) Logic
(function() {
'use strict';

function getPanik() {
  if (!window.Panik) {
    console.error('Panik pa chaje');
    return null;
  }
  return window.Panik;
}

function addToCart(product, quantity, size, color) {
  var P = getPanik();
  if (!P) return;
  quantity = quantity || 1;
  size = size || null;
  color = color || null;

  var key = product.id + '-' + (size || '') + '-' + (color || '');
  var existing = P.Store.cart.find(function(i) { return i.key === key; });
  if (existing) {
    existing.quantity += quantity;
  } else {
    P.Store.cart.push({
      key: key,
      product_id: product.id,
      name: product.name,
      price: product.price,
      image: (product.images && product.images[0]) || null,
      size: size,
      color: color,
      quantity: quantity,
      slug: product.slug
    });
  }
  P.saveCart();
  P.toast('Added to cart: ' + product.name, 'success');
}

function removeFromCart(key) {
  var P = getPanik();
  if (!P) return;
  P.Store.cart = P.Store.cart.filter(function(i) { return i.key !== key; });
  P.saveCart();
}

function updateQty(key, delta) {
  var P = getPanik();
  if (!P) return;
  var item = P.Store.cart.find(function(i) { return i.key === key; });
  if (!item) return;
  item.quantity = Math.max(1, item.quantity + delta);
  P.saveCart();
}

function cartSubtotal() {
  var P = getPanik();
  if (!P) return 0;
  return P.Store.cart.reduce(function(s, i) { return s + i.price * i.quantity; }, 0);
}

function renderCartPage() {
  var P = getPanik();
  if (!P) return;
  var container = document.getElementById('cart-content');
  var summaryEl = document.getElementById('cart-summary');
  if (!container) return;

  if (P.Store.cart.length === 0) {
    container.innerHTML = '<div class="card text-center" style="padding:60px 20px; background:#141414; border-radius:16px; border:1px solid #222;">' +
      '<h3 style="color:#fff;">Your cart is empty</h3>' +
      '<p style="color:#888; margin:12px 0 24px;">Add some items to get started.</p>' +
      '<a href="/collection.html" class="btn btn-primary" style="background:#00ff88; color:#000; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:600;">Browse Collection</a></div>';
    if (summaryEl) summaryEl.style.display = 'none';
    return;
  }

  var html = '';
  P.Store.cart.forEach(function(item) {
    html += '<div class="cart-item" style="display:flex; gap:16px; align-items:center; background:#141414; border:1px solid #222; border-radius:12px; padding:16px; margin-bottom:12px;">' +
      '<div style="width:80px; height:80px; border-radius:8px; overflow:hidden; background:#000; flex-shrink:0;">' +
        '<img src="' + P.escapeHTML(item.image || '/images/logo.png') + '" style="width:100%; height:100%; object-fit:cover;" onerror="this.src=\'https://via.placeholder.com/80/141414/666?text=No+Img\'">' +
      '</div>' +
      '<div style="flex:1;">' +
        '<div style="font-weight:600; color:#fff; font-size:16px; margin-bottom:4px;">' + P.escapeHTML(item.name) + '</div>' +
        '<div style="color:#888; font-size:12px; margin-bottom:8px;">' +
          (item.size ? 'Size: ' + P.escapeHTML(item.size) + ' | ' : '') +
          (item.color ? 'Color: ' + P.escapeHTML(item.color) : '') +
        '</div>' +
        '<div style="display:flex; align-items:center; gap:12px;">' +
          '<button onclick="window.PanikCart.updateQty(\'' + item.key + '\', -1); window.PanikCart.renderCartPage();" style="width:30px; height:30px; border-radius:6px; background:#222; border:1px solid #333; color:#fff; cursor:pointer;">-</button>' +
          '<span style="color:#fff; font-weight:600;">' + item.quantity + '</span>' +
          '<button onclick="window.PanikCart.updateQty(\'' + item.key + '\', 1); window.PanikCart.renderCartPage();" style="width:30px; height:30px; border-radius:6px; background:#222; border:1px solid #333; color:#fff; cursor:pointer;">+</button>' +
          '<button onclick="window.PanikCart.removeFromCart(\'' + item.key + '\'); window.PanikCart.renderCartPage();" style="margin-left:10px; background:none; border:none; color:#ff0040; cursor:pointer; font-size:13px;">Remove</button>' +
        '</div>' +
      '</div>' +
      '<div style="text-align:right;">' +
        '<div style="font-weight:700; color:#00ff88; font-size:16px;">' + P.formatPrice(item.price * item.quantity) + '</div>' +
        '<div style="color:#888; font-size:11px;">' + P.formatPrice(item.price) + ' each</div>' +
      '</div></div>';
  });
  container.innerHTML = html;

  if (summaryEl) {
    var sub = cartSubtotal();
    summaryEl.style.display = 'block';
    summaryEl.innerHTML = '<div class="card" style="background:#141414; padding:24px; border-radius:16px; border:1px solid #222; position:sticky; top:100px;">' +
      '<h3 style="margin-bottom:20px; color:#fff;">Order Summary</h3>' +
      '<div style="display:flex; justify-content:space-between; margin-bottom:10px; color:#888;">' +
        '<span>Subtotal</span><span>' + P.formatPrice(sub) + '</span></div>' +
      '<div style="display:flex; justify-content:space-between; margin-bottom:10px; color:#888;">' +
        '<span>Shipping</span><span>Calculated at checkout</span></div>' +
      '<div style="border-top:1px solid #333; margin:16px 0; padding-top:16px; display:flex; justify-content:space-between; font-weight:700; font-size:18px; color:#fff;">' +
        '<span>Total</span><span style="color:#00ff88;">' + P.formatPrice(sub) + '</span></div>' +
      '<a href="/checkout.html" style="display:block; text-align:center; background:#00ff88; color:#000; text-decoration:none; padding:14px; border-radius:8px; font-weight:700; margin-top:16px;">Proceed to Checkout</a></div>';
  }
}

window.PanikCart = {
  addToCart: addToCart,
  removeFromCart: removeFromCart,
  updateQty: updateQty,
  cartSubtotal: cartSubtotal,
  renderCartPage: renderCartPage
};

document.addEventListener('DOMContentLoaded', function() {
  if (window.Panik) {
    if (document.getElementById('cart-content')) renderCartPage();
  } else {
    var tries = 0;
    var interval = setInterval(function() {
      tries++;
      if (window.Panik) { clearInterval(interval); if (document.getElementById('cart-content')) renderCartPage(); }
      else if (tries > 50) clearInterval(interval);
    }, 100);
  }
});

})();
