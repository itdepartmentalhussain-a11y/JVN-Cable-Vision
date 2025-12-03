const API_BASE = "http://localhost:4000";

const state = {
  user: null,
  cart: []
};

const formatCurrency = (value) =>
  `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

function setConnectionStatus(online) {
  const el = document.getElementById("connectionStatus");
  if (!el) return;
  el.textContent = online ? "Online" : "Offline";
  el.classList.toggle("badge-success", online);
  el.classList.toggle("badge-error", !online);
}

async function fetchJSON(path) {
  try {
    const res = await fetch(`${API_BASE}${path}`);
    setConnectionStatus(true);
    if (!res.ok) throw new Error("Request failed");
    return await res.json();
  } catch (err) {
    console.error(err);
    setConnectionStatus(false);
    throw err;
  }
}

function renderCatalog(products) {
  const grid = document.getElementById("catalogGrid");
  const status = document.getElementById("catalogStatus");
  if (!grid || !status) return;
  grid.innerHTML = "";
  if (!products.length) {
    grid.innerHTML = '<p class="empty-text">No products available.</p>';
    status.textContent = "0 items";
    return;
  }
  status.textContent = `${products.length} items`;
  products.forEach((p) => {
    const div = document.createElement("button");
    div.className = "catalog-item";
    div.innerHTML = `
      <div class="catalog-item-name">${p.name}</div>
      <div class="catalog-item-meta">
        <span>${p.category}</span>
        <span class="catalog-item-price">${formatCurrency(p.basePrice)}</span>
      </div>
    `;
    div.addEventListener("click", () => addToCart(p));
    grid.appendChild(div);
  });
}

function renderCart() {
  const list = document.getElementById("cartList");
  const count = document.getElementById("cartCount");
  const subtotalEl = document.getElementById("subtotalValue");
  const taxEl = document.getElementById("taxValue");
  const totalEl = document.getElementById("totalValue");
  const invoiceBtn = document.getElementById("invoiceBtn");

  if (!list || !count || !subtotalEl || !taxEl || !totalEl || !invoiceBtn) return;

  if (!state.cart.length) {
    list.classList.add("empty");
    list.innerHTML = '<p class="empty-text">No items yet. Select products from catalog.</p>';
    count.textContent = "0 items";
    subtotalEl.textContent = "₹0";
    taxEl.textContent = "₹0";
    totalEl.textContent = "₹0";
    invoiceBtn.disabled = true;
    return;
  }

  list.classList.remove("empty");
  list.innerHTML = "";
  state.cart.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "cart-row";
    row.innerHTML = `
      <div class="cart-row-main">
        <span class="cart-row-name">${item.name}</span>
        <span class="cart-row-price">${formatCurrency(item.basePrice)}</span>
      </div>
      <button class="cart-row-remove" type="button">Remove</button>
    `;
    row.querySelector(".cart-row-remove").addEventListener("click", () => {
      state.cart.splice(idx, 1);
      renderCart();
    });
    list.appendChild(row);
  });

  const subtotal = state.cart.reduce((sum, item) => sum + item.basePrice, 0);
  const tax = Math.round(subtotal * 0.18);
  const total = subtotal + tax;

  count.textContent = `${state.cart.length} item${state.cart.length > 1 ? "s" : ""}`;
  subtotalEl.textContent = formatCurrency(subtotal);
  taxEl.textContent = formatCurrency(tax);
  totalEl.textContent = formatCurrency(total);
  invoiceBtn.disabled = false;
}

function addToCart(product) {
  state.cart.push(product);
  renderCart();
}

async function createInvoice() {
  const status = document.getElementById("statusMessage");
  const invoiceBtn = document.getElementById("invoiceBtn");
  const customerInput = document.getElementById("customerInput");
  if (!invoiceBtn || !status || !customerInput || !state.cart.length) return;

  invoiceBtn.disabled = true;
  status.textContent = "Creating invoice…";

  const subtotal = state.cart.reduce((sum, item) => sum + item.basePrice, 0);
  const taxTotal = Math.round(subtotal * 0.18);
  const total = subtotal + taxTotal;

  const body = {
    customerId: customerInput.value || "walkin",
    currency: "INR",
    totalAmount: total,
    lines: state.cart.map((item) => ({
      description: item.name,
      quantity: 1,
      unitPrice: item.basePrice,
      taxAmount: Math.round(item.basePrice * 0.18),
      itemType: "product"
    }))
  };

  try {
    const res = await fetch(`${API_BASE}/invoices`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error("Failed to create invoice");
    const json = await res.json();
    const invoiceId = json?.data?.id;
    status.textContent = `Invoice created (${invoiceId ?? "ID pending"}) – proceed to payment in mobile/other flow.`;
    state.cart = [];
    renderCart();
  } catch (err) {
    console.error(err);
    status.textContent = "Unable to create invoice. Check connectivity and retry.";
  } finally {
    invoiceBtn.disabled = !state.cart.length;
  }
}

function showView(view) {
  const loginView = document.getElementById("loginView");
  const billingView = document.getElementById("billingView");
  if (!loginView || !billingView) return;

  if (view === "login") {
    loginView.hidden = false;
    billingView.hidden = true;
  } else {
    loginView.hidden = true;
    billingView.hidden = false;
  }
}

function updateUserUI() {
  const badge = document.getElementById("userRoleBadge");
  const logoutBtn = document.getElementById("logoutBtn");
  if (!badge || !logoutBtn) return;
  if (!state.user) {
    badge.textContent = "Signed out";
    badge.className = "badge badge-muted";
    logoutBtn.hidden = true;
    showView("login");
  } else {
    badge.textContent = `${state.user.role} · ${state.user.name}`;
    badge.className = "badge badge-success";
    logoutBtn.hidden = false;
    showView("billing");
  }
}

function initLogin() {
  const form = document.getElementById("loginForm");
  const usernameInput = document.getElementById("usernameInput");
  const passwordInput = document.getElementById("passwordInput");
  const logoutBtn = document.getElementById("logoutBtn");

  if (!form || !usernameInput || !passwordInput || !logoutBtn) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    if (!username || !password) return;
    const role = username.toLowerCase() === "manager" ? "manager" : "cashier";
    state.user = { name: username, role };
    updateUserUI();
  });

  logoutBtn.addEventListener("click", () => {
    state.user = null;
    state.cart = [];
    renderCart();
    updateUserUI();
  });
}

async function initCatalog() {
  const status = document.getElementById("catalogStatus");
  if (status) status.textContent = "Loading…";
  try {
    const data = await fetchJSON("/catalog/products");
    renderCatalog(data.data ?? []);
  } catch {
    if (status) status.textContent = "Offline";
  }
}

function initBillingActions() {
  const invoiceBtn = document.getElementById("invoiceBtn");
  if (!invoiceBtn) return;
  invoiceBtn.addEventListener("click", () => {
    if (!state.cart.length) return;
    createInvoice();
  });
}

window.addEventListener("load", () => {
  initLogin();
  initBillingActions();
  initCatalog();
  renderCart();
  updateUserUI();
});


