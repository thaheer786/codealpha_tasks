const CART_KEY = 'novacart_cart';

function getCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadges();
}

function addToCart(product, quantity = 1) {
  const qty = Math.max(1, parseInt(quantity, 10) || 1);
  if (product.stock !== undefined && product.stock <= 0) {
    showToast('This product is currently out of stock.', 'error');
    return false;
  }

  const cart = getCart();
  const existingIndex = cart.findIndex((item) => item.productId === product._id);

  if (existingIndex > -1) {
    const maxStock = product.stock ?? cart[existingIndex].stock ?? 99;
    const nextQty = Math.min(maxStock, cart[existingIndex].quantity + qty);
    if (nextQty === cart[existingIndex].quantity && nextQty >= maxStock) {
      showToast(`Maximum available stock (${maxStock}) reached in cart.`, 'error');
      return false;
    }
    cart[existingIndex].quantity = nextQty;
    cart[existingIndex].price = Number(product.price);
    cart[existingIndex].stock = maxStock;
  } else {
    const maxStock = product.stock ?? 99;
    cart.push({
      productId: product._id,
      name: product.name,
      price: Number(product.price),
      image: product.image,
      category: product.category,
      stock: maxStock,
      quantity: Math.min(qty, maxStock),
    });
  }

  saveCart(cart);
  showToast(`Added "${product.name}" to your cart.`, 'success');
  return true;
}

function updateCartQuantity(productId, newQuantity) {
  const cart = getCart();
  const idx = cart.findIndex((item) => item.productId === productId);
  if (idx === -1) return cart;

  const qty = parseInt(newQuantity, 10);
  if (Number.isNaN(qty) || qty <= 0) {
    cart.splice(idx, 1);
  } else {
    const maxStock = cart[idx].stock ?? 99;
    cart[idx].quantity = Math.min(qty, maxStock);
  }

  saveCart(cart);
  return cart;
}

function removeFromCart(productId) {
  const cart = getCart().filter((item) => item.productId !== productId);
  saveCart(cart);
  return cart;
}

function clearCart() {
  localStorage.removeItem(CART_KEY);
  updateCartBadges();
}

function getCartCount() {
  return getCart().reduce((sum, item) => sum + item.quantity, 0);
}

function getCartTotals() {
  const cart = getCart();
  const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const shipping = 0; // Free Cash on Delivery Shipping
  const total = subtotal + shipping;
  return {
    itemCount: cart.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: Number(subtotal.toFixed(2)),
    shipping,
    total: Number(total.toFixed(2)),
  };
}

function updateCartBadges() {
  const count = getCartCount();
  document.querySelectorAll('.cart-badge').forEach((badge) => {
    badge.textContent = count;
  });
}
