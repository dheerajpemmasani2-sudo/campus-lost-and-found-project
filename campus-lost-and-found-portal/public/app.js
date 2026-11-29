const API = "/api";
let token = localStorage.getItem("campusToken");
let currentUser = JSON.parse(localStorage.getItem("campusUser") || "null");
let authMode = "login";

const $ = (id) => document.getElementById(id);
function headers(json = true) {
  const h = {};
  if (json) h["Content-Type"] = "application/json";
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}
async function request(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Something went wrong.");
  return data;
}
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}
function openModal(id) { $(id).classList.remove("hidden"); }
function closeModal(id) { $(id).classList.add("hidden"); }
document.querySelectorAll("[data-close]").forEach(btn => btn.addEventListener("click", () => closeModal(btn.dataset.close)));
document.querySelectorAll(".modal").forEach(modal => modal.addEventListener("click", e => { if (e.target === modal) modal.classList.add("hidden"); }));

function updateAccount() {
  if (!currentUser) {
    $("accountArea").innerHTML = '<button class="btn btn-outline" id="loginOpen">Login</button><button class="btn" id="registerOpen">Sign up</button>';
    $("myArea").classList.add("hidden");
    $("loginOpen").onclick = () => showAuth("login");
    $("registerOpen").onclick = () => showAuth("register");
  } else {
    $("accountArea").innerHTML = `<span style="align-self:center;font-size:13px;color:#526176">Hi, ${escapeHtml(currentUser.name)}</span><button class="btn btn-outline" id="logoutButton">Logout</button>`;
    $("logoutButton").onclick = logout;
    $("myArea").classList.remove("hidden");
    loadMyClaims();
    if (currentUser.role === "admin") {
      $("adminArea").classList.remove("hidden");
      loadAdminClaims();
    } else $("adminArea").classList.add("hidden");
  }
}
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
}
function showAuth(mode) {
  authMode = mode;
  $("authTitle").textContent = mode === "login" ? "Login" : "Create account";
  $("authSubmit").textContent = mode === "login" ? "Login" : "Create account";
  $("nameField").classList.toggle("hidden", mode === "login");
  $("authSwitch").innerHTML = mode === "login" ? 'New here? <a href="#" id="switchAuth">Create an account</a>' : 'Already registered? <a href="#" id="switchAuth">Login</a>';
  $("switchAuth").onclick = e => { e.preventDefault(); showAuth(mode === "login" ? "register" : "login"); };
  $("authMessage").textContent = "";
  $("authForm").reset();
  openModal("authModal");
}
$("loginOpen").onclick = () => showAuth("login");
$("registerOpen").onclick = () => showAuth("register");
$("authForm").addEventListener("submit", async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target).entries());
  try {
    const data = await request(`${API}/auth/${authMode}`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
    token = data.token; currentUser = data.user;
    localStorage.setItem("campusToken", token);
    localStorage.setItem("campusUser", JSON.stringify(currentUser));
    closeModal("authModal"); updateAccount(); toast(data.message); loadItems();
  } catch (error) { $("authMessage").textContent = error.message; }
});
function logout() {
  token = null; currentUser = null;
  localStorage.removeItem("campusToken"); localStorage.removeItem("campusUser");
  updateAccount(); toast("You have logged out."); loadItems();
}

async function loadItems() {
  const search = $("searchInput").value.trim();
  const type = $("typeFilter").value;
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (type) params.set("type", type);
  try {
    const items = await request(`${API}/items?${params.toString()}`);
    $("totalCount").textContent = items.length;
    $("lostCount").textContent = items.filter(i => i.type === "lost").length;
    $("foundCount").textContent = items.filter(i => i.type === "found").length;
    const grid = $("itemsGrid");
    if (!items.length) { grid.innerHTML = '<div class="empty-state">No items found. Try another search or post a report.</div>'; return; }
    grid.innerHTML = items.map(item => `
      <article class="item-card">
        <div class="item-image">${item.image ? `<img src="${item.image}" alt="${escapeHtml(item.title)}">` : (item.category === "Electronics" ? "🎧" : item.category === "Books & stationery" ? "📚" : item.category === "Clothing" ? "🧥" : item.category === "Documents & ID" ? "🪪" : "🎒")}</div>
        <div class="item-content">
          <div class="item-top"><span class="pill ${item.type}">${item.type}</span><span class="pill ${item.status === "claimed" ? "claimed" : ""}">${item.status}</span></div>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.description)}</p>
          <div class="item-meta"><span>📍 ${escapeHtml(item.location)}</span><span>${new Date(item.date).toLocaleDateString()}</span></div>
          <div class="item-meta"><span>${escapeHtml(item.category)}</span><span>By ${escapeHtml(item.postedBy?.name || "Campus user")}</span></div>
          ${item.status === "open" && currentUser && item.postedBy?._id !== currentUser.id ? `<button class="btn claim-button" data-id="${item._id}">Claim this item</button>` : ""}
        </div>
      </article>`).join("");
    document.querySelectorAll(".claim-button").forEach(button => button.onclick = () => {
      $("claimForm").elements.itemId.value = button.dataset.id;
      $("claimMessage").textContent = ""; $("claimForm").reset();
      $("claimForm").elements.itemId.value = button.dataset.id;
      openModal("claimModal");
    });
  } catch (error) { $("itemsGrid").innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`; }
}
$("searchButton").onclick = loadItems;
$("typeFilter").onchange = loadItems;
$("searchInput").addEventListener("keydown", e => { if (e.key === "Enter") loadItems(); });

$("reportOpen").onclick = () => {
  if (!currentUser) return showAuth("login");
  $("itemForm").reset(); $("itemMessage").textContent = ""; openModal("itemModal");
};
$("itemForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = new FormData(e.target);
  try {
    const response = await fetch(`${API}/items`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not post item.");
    closeModal("itemModal"); toast(data.message); loadItems();
  } catch (error) { $("itemMessage").textContent = error.message; }
});
$("claimForm").addEventListener("submit", async e => {
  e.preventDefault();
  const form = new FormData(e.target);
  const itemId = form.get("itemId");
  try {
    const data = await request(`${API}/claims/${itemId}`, { method: "POST", headers: headers(), body: JSON.stringify({ message: form.get("message") }) });
    closeModal("claimModal"); toast(data.message); loadMyClaims();
  } catch (error) { $("claimMessage").textContent = error.message; }
});
async function loadMyClaims() {
  if (!token) return;
  try {
    const claims = await request(`${API}/claims/mine`, { headers: headers(false) });
    $("myClaims").innerHTML = claims.length ? claims.map(c => `<div class="claim-row"><div><b>${escapeHtml(c.item?.title || "Item removed")}</b><p>${escapeHtml(c.message)} · Status: ${escapeHtml(c.status)}</p></div></div>`).join("") : '<p class="muted">You have not submitted any claims yet.</p>';
  } catch (e) { $("myClaims").innerHTML = `<p class="muted">${escapeHtml(e.message)}</p>`; }
}
async function loadAdminClaims() {
  try {
    const claims = await request(`${API}/claims/admin/all`, { headers: headers(false) });
    $("adminClaims").innerHTML = claims.length ? claims.map(c => `<div class="claim-row"><div><b>${escapeHtml(c.item?.title || "Item removed")}</b><p>${escapeHtml(c.claimant?.name || "User")} (${escapeHtml(c.claimant?.email || "")}) · ${escapeHtml(c.message)} · ${escapeHtml(c.status)}</p></div>${c.status === "pending" ? `<div class="claim-actions"><button class="btn" data-review="${c._id}" data-status="approved">Approve</button><button class="btn btn-outline" data-review="${c._id}" data-status="rejected">Reject</button></div>` : ""}</div>`).join("") : '<p class="muted">No claims to review.</p>';
    document.querySelectorAll("[data-review]").forEach(btn => btn.onclick = async () => {
      try {
        const result = await request(`${API}/claims/${btn.dataset.review}/review`, { method: "PATCH", headers: headers(), body: JSON.stringify({ status: btn.dataset.status }) });
        toast(result.message); loadAdminClaims(); loadItems();
      } catch (e) { toast(e.message); }
    });
  } catch (e) { $("adminClaims").innerHTML = `<p class="muted">${escapeHtml(e.message)}</p>`; }
}
updateAccount();
loadItems();
