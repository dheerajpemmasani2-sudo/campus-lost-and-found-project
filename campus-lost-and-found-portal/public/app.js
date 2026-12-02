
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

function openModal(id) {
  $(id).classList.remove("hidden");
}

function closeModal(id) {
  $(id).classList.add("hidden");
}

document.querySelectorAll("[data-close]").forEach(btn => {
  btn.addEventListener("click", () => closeModal(btn.dataset.close));
});

document.querySelectorAll(".modal").forEach(modal => {
  modal.addEventListener("click", e => {
    if (e.target === modal) modal.classList.add("hidden");
  });
});

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

function getUserId() {
  return String(currentUser?.id || currentUser?._id || "");
}

function updateAccount() {
  if (!currentUser) {
    $("accountArea").innerHTML = `
      <button class="btn btn-outline" id="loginOpen">Login</button>
      <button class="btn" id="registerOpen">Sign up</button>
    `;

    $("myArea").classList.add("hidden");

    $("loginOpen").onclick = () => showAuth("login");
    $("registerOpen").onclick = () => showAuth("register");
  } else {
    $("accountArea").innerHTML = `
      <span style="align-self:center;font-size:13px;color:#526176">
        Hi, ${escapeHtml(currentUser.name)}
      </span>
      <button class="btn btn-outline" id="logoutButton">Logout</button>
    `;

    $("logoutButton").onclick = logout;
    $("myArea").classList.remove("hidden");

    loadMyClaims();
    loadReceivedClaims();
  }
}

function showAuth(mode) {
  authMode = mode;

  $("authTitle").textContent = mode === "login" ? "Login" : "Create account";
  $("authSubmit").textContent = mode === "login" ? "Login" : "Create account";
  $("nameField").classList.toggle("hidden", mode === "login");

  $("authSwitch").innerHTML = mode === "login"
    ? 'New here? <a href="#" id="switchAuth">Create an account</a>'
    : 'Already registered? <a href="#" id="switchAuth">Login</a>';

  $("switchAuth").onclick = e => {
    e.preventDefault();
    showAuth(mode === "login" ? "register" : "login");
  };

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
    const data = await request(`${API}/auth/${authMode}`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(body)
    });

    token = data.token;
    currentUser = data.user;

    localStorage.setItem("campusToken", token);
    localStorage.setItem("campusUser", JSON.stringify(currentUser));

    closeModal("authModal");
    updateAccount();
    toast(data.message);
    loadItems();
  } catch (error) {
    $("authMessage").textContent = error.message;
  }
});

function logout() {
  token = null;
  currentUser = null;

  localStorage.removeItem("campusToken");
  localStorage.removeItem("campusUser");

  updateAccount();
  toast("You have logged out.");
  loadItems();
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

    if (!items.length) {
      grid.innerHTML = '<div class="empty-state">No items found. Try another search or post a report.</div>';
      return;
    }

    grid.innerHTML = items.map(item => `
      <article class="item-card">
        <div class="item-image">
          ${item.image
            ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}">`
            : (item.category === "Electronics" ? "🎧" :
               item.category === "Books & stationery" ? "📚" :
               item.category === "Clothing" ? "🧥" :
               item.category === "Documents & ID" ? "🪪" : "🎒")}
        </div>

        <div class="item-content">
          <div class="item-top">
            <span class="pill ${escapeHtml(item.type)}">${escapeHtml(item.type)}</span>
            <span class="pill ${item.status === "claimed" ? "claimed" : ""}">${escapeHtml(item.status)}</span>
          </div>

          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.description)}</p>

          <div class="item-meta">
            <span>📍 ${escapeHtml(item.location)}</span>
            <span>${new Date(item.date).toLocaleDateString()}</span>
          </div>

          <div class="item-meta">
            <span>${escapeHtml(item.category)}</span>
            <span>By ${escapeHtml(item.postedBy?.name || "Campus user")}</span>
          </div>

          ${item.status === "open" && currentUser &&
            String(item.postedBy?._id || item.postedBy) !== getUserId()
            ? `<button class="btn claim-button" data-id="${item._id}">Claim this item</button>`
            : ""}
        </div>
      </article>
    `).join("");

    document.querySelectorAll(".claim-button").forEach(button => {
      button.onclick = () => {
        $("claimForm").elements.itemId.value = button.dataset.id;
        $("claimMessage").textContent = "";
        $("claimForm").reset();
        $("claimForm").elements.itemId.value = button.dataset.id;
        openModal("claimModal");
      };
    });

  } catch (error) {
    $("itemsGrid").innerHTML = `
      <div class="empty-state">${escapeHtml(error.message)}</div>
    `;
  }
}

$("searchButton").onclick = loadItems;
$("typeFilter").onchange = loadItems;

$("searchInput").addEventListener("keydown", e => {
  if (e.key === "Enter") loadItems();
});

$("reportOpen").onclick = () => {
  if (!currentUser) return showAuth("login");

  $("itemForm").reset();
  $("itemMessage").textContent = "";
  openModal("itemModal");
};

$("itemForm").addEventListener("submit", async e => {
  e.preventDefault();

  const form = new FormData(e.target);

  try {
    const response = await fetch(`${API}/items`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Could not post item.");
    }

    closeModal("itemModal");
    toast(data.message);
    loadItems();
    loadReceivedClaims();

  } catch (error) {
    $("itemMessage").textContent = error.message;
  }
});

// Submit a claim
$("claimForm").addEventListener("submit", async e => {
  e.preventDefault();

  const form = new FormData(e.target);
  const itemId = form.get("itemId");

  try {
    const data = await request(`${API}/claims/${itemId}`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        message: form.get("message")
      })
    });

    closeModal("claimModal");
    toast(data.message);
    loadMyClaims();

  } catch (error) {
    $("claimMessage").textContent = error.message;
  }
});

// Display claims submitted by the logged-in student
async function loadMyClaims() {
  if (!token) return;

  try {
    const claims = await request(`${API}/claims/mine`, {
      headers: headers(false)
    });

    $("myClaims").innerHTML = claims.length
      ? claims.map(c => `
        <div class="claim-row">
          <div>
            <b>${escapeHtml(c.item?.title || "Item removed")}</b>
            <p>${escapeHtml(c.message)}</p>
            <p>Status: <strong>${escapeHtml(c.status)}</strong></p>
          </div>
        </div>
      `).join("")
      : '<p class="muted">You have not submitted any claims yet.</p>';

  } catch (error) {
    $("myClaims").innerHTML = `
      <p class="muted">${escapeHtml(error.message)}</p>
    `;
  }
}

// Display claims received on items reported by the logged-in student
async function loadReceivedClaims() {
  if (!token) return;

  try {
    const claims = await request(`${API}/claims/received`, {
      headers: headers(false)
    });

    $("receivedClaims").innerHTML = claims.length
      ? claims.map(c => `
        <div class="claim-row">
          <div>
            <b>${escapeHtml(c.item?.title || "Item removed")}</b>
            <p>Claimed by: ${escapeHtml(c.claimant?.name || "Student")}</p>
            <p>Email: ${escapeHtml(c.claimant?.email || "")}</p>
            <p>Reason: ${escapeHtml(c.message)}</p>
            <p>Status: <strong>${escapeHtml(c.status)}</strong></p>
          </div>

          ${c.status === "pending" ? `
            <div class="claim-actions">
              <button class="btn" data-review="${c._id}" data-status="approved">
                Approve
              </button>
              <button class="btn btn-outline" data-review="${c._id}" data-status="rejected">
                Reject
              </button>
            </div>
          ` : ""}
        </div>
      `).join("")
      : '<p class="muted">No students have submitted claims on your items yet.</p>';

    document.querySelectorAll("#receivedClaims [data-review]").forEach(button => {
      button.onclick = () => reviewClaim(button);
    });

  } catch (error) {
    $("receivedClaims").innerHTML = `
      <p class="muted">${escapeHtml(error.message)}</p>
    `;
  }
}

// Approve or reject a claim
async function reviewClaim(button) {
  const claimId = button.dataset.review;
  const status = button.dataset.status;

  const action = status === "approved" ? "approve" : "reject";

  if (!confirm(`Are you sure you want to ${action} this claim?`)) {
    return;
  }

  button.disabled = true;

  try {
    const result = await request(`${API}/claims/${claimId}/review`, {
      method: "PATCH",
      headers: headers(),
      body: JSON.stringify({ status })
    });

    toast(result.message);

    await loadReceivedClaims();
    await loadMyClaims();
    await loadItems();

  } catch (error) {
    toast(error.message);
    button.disabled = false;
  }
}

updateAccount();
loadItems();
