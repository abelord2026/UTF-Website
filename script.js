"use strict";
const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
$("#theme").onclick = () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("utf-theme", root.dataset.theme);
  } catch {}
};
function menu(open) {
  $("#menu").setAttribute("aria-expanded", String(open));
  $("#nav").classList.toggle("open", open);
}
$("#menu").onclick = () => menu(!$("#nav").classList.contains("open"));
document.addEventListener("click", (e) => {
  if (!e.target.closest("#menu")) menu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#nav").classList.contains("open")) {
    menu(false);
    $("#menu").focus();
  }
});
const nav = all("nav a");
function highlight() {
  const current = nav.filter((a) => $(a.hash).getBoundingClientRect().top < 125).pop();
  for (const a of nav) {
    a.classList.toggle("active", a === current);
    if (a === current) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  }
}
addEventListener("scroll", highlight, { passive: true });
highlight();

const shots = all(".shot"),
  choices = all("[data-show]"),
  viewer = $("#viewer");
let selection = 0,
  slides = [],
  slide = 0;
function select(buttons, active) {
  buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === active)));
}
choices.forEach(
  (b, i) =>
    (b.onclick = () => {
      selection = i;
      select(choices, b);
      $("#showImg").src = shots[i].querySelector("img").src;
      $("#showImg").alt = shots[i].dataset.title;
      $("#showCaption").textContent = shots[i].dataset.title + " · Sample data";
    }),
);
const filters = all("#filters button");
filters.forEach(
  (b) =>
    (b.onclick = () => {
      select(filters, b);
      const group = b.textContent.trim();
      shots.forEach((s) => (s.hidden = group !== "All" && group !== s.dataset.group));
      $("#galleryNote").textContent =
        {
          "Customer Management":
            "Storage Manager sets the destination. Use project names in Settings to group customer files.",
          Reports: "Transfer history is available today. Dedicated reports are planned.",
        }[group] || shots.filter((s) => !s.hidden).length + " of " + shots.length + " screenshots";
    }),
);
function renderSlide(n) {
  slide = (n + slides.length) % slides.length;
  const item = slides[slide];
  $("#viewerTitle").textContent = $("#viewImg").alt = item.dataset.title;
  $("#viewImg").src = item.querySelector("img").src;
  $("#slideNo").textContent = slide + 1 + " / " + slides.length;
  $("#prev").disabled = $("#next").disabled = slides.length === 1;
}
function openViewer(items, item) {
  slides = items;
  renderSlide(items.indexOf(item));
  viewer.showModal();
}
$("#showZoom").onclick = () => openViewer(shots.slice(0, choices.length), shots[selection]);
shots.forEach(
  (item) =>
    (item.onclick = () =>
      openViewer(
        shots.filter((s) => !s.hidden),
        item,
      )),
);
$("#prev").onclick = () => renderSlide(slide - 1);
$("#next").onclick = () => renderSlide(slide + 1);
viewer.onkeydown = (e) => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    renderSlide(slide + (e.key === "ArrowLeft" ? -1 : 1));
  }
};
all("[data-close]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
all("dialog").forEach(
  (d) =>
    (d.onclick = (e) => {
      const r = d.getBoundingClientRect();
      if (
        e.target === d &&
        (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      )
        d.close();
    }),
);
const guide = $("#guide");
const getDoc = () => document.getElementById("doc-" + location.hash.slice(1));
function showDoc() {
  const doc = getDoc();
  if (!doc) return guide.close();
  $("#guideTitle").textContent = doc.dataset.title;
  $("#body").replaceChildren(doc.content.cloneNode(true));
  guide.showModal();
  guide.scrollTop = 0;
}
guide.onclose = () => {
  if (getDoc()) history.replaceState(null, "", location.pathname + location.search);
};
addEventListener("hashchange", showDoc);
showDoc();

// Public API only. Never embed a personal access token in a static site.
const repo = "abelord2026/UTF-Website";
const github = "https://github.com/" + repo;
const api = "https://api.github.com/repos/" + repo;
const format = (n) => n.toLocaleString("en-US");
async function request(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) throw Error("Unavailable");
    return { data: await response.json(), links: response.headers.get("link") || "" };
  } finally {
    clearTimeout(timeout);
  }
}
function setLink(id, url) {
  const el = $(id);
  if (url) {
    el.href = url;
    el.removeAttribute("aria-disabled");
  } else {
    el.removeAttribute("href");
    el.setAttribute("aria-disabled", "true");
  }
}
function release({ data: r }) {
  const date = new Date(r.published_at);
  if (!r.tag_name || isNaN(date) || !Array.isArray(r.assets) || r.draft || r.prerelease) return;
  const tag = encodeURIComponent(r.tag_name);
  const files = r.assets.filter((f) => f.name && (!f.state || f.state === "uploaded"));
  const installer = files.find(
    (f) => /(setup|installer).*\.exe$/i.test(f.name) && !/arm64|x86|portable/i.test(f.name),
  );
  const portable = files.find(
    (f) => /portable.*\.(zip|exe)$/i.test(f.name) && !/linux|macos|arm64|x86/i.test(f.name),
  );
  const link = (f) => f && github + "/releases/download/" + tag + "/" + encodeURIComponent(f.name);
  const pinned = r.tag_name === "v1.3.0" && installer?.name === "UFT-1.3.0-Setup-win-x64.exe";
  const digest = /^sha256:[a-f0-9]{64}$/i.test(installer?.digest)
    ? installer.digest.slice(7).toLowerCase()
    : "";
  const mismatch =
    pinned && (installer.size !== 171849215 || (digest && digest !== $("#digest").textContent));
  if (mismatch) {
    setLink("#installer", null);
    $("#files").replaceChildren();
    $("#availability").textContent =
      "Installer differs from the saved v1.3.0 release. Do not install it. Contact the maintainer.";
    return;
  }
  all("[data-version]").forEach((el) => (el.textContent = r.tag_name));
  $("#date").textContent = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  $("#size").textContent = installer ? (installer.size / 1048576).toFixed(1) + " MiB" : "Unavailable";
  $("#count").textContent = format(files.reduce((a, f) => a + f.download_count, 0));
  $("#files").replaceChildren(
    ...files.map((f) => {
      const a = document.createElement("a");
      a.href = link(f);
      a.textContent = f.name + " · " + format(f.download_count) + " downloads";
      return a;
    }),
  );
  if (!files.length) $("#files").textContent = "No files attached.";
  setLink("#installer", link(installer));
  setLink("#portable", link(portable));
  $("#portableStatus").hidden = !!portable;
  $("#notes").href = github + "/releases/tag/" + tag;
  if (!pinned) $("#digest").textContent = digest || "No installer digest supplied by GitHub.";
  $("#copy").hidden = !(pinned || digest);
  $("#availability").textContent =
    "Latest stable GitHub release." + (installer ? "" : " No Windows x64 installer attached.");
  if (!pinned)
    $("#warning").textContent = "Review the release notes and verify the checksum before installing.";
}
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("#digest").textContent);
    $("#copied").textContent = "Checksum copied";
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("#digest"));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    $("#copied").textContent = "Checksum selected. Use Copy on your device.";
  }
};
function community({ data }) {
  $("#stars").textContent = format(data.stargazers_count);
  if (data.has_discussions) $("#discuss").href = github + "/discussions";
  $("#communityNote").textContent = data.has_discussions
    ? "Explore the project and join the conversation."
    : "Discussions are disabled. Use GitHub Issues for feedback.";
  request(api + "/contributors?per_page=1")
    .then(({ links, data }) => {
      const last = links.match(/[?&]page=(\d+)>; rel="last"/);
      if (last || !links) $("#contributors").textContent = format(last ? Number(last[1]) : data.length);
    })
    .catch(() => {});
  request(
    "https://api.github.com/search/issues?q=" + encodeURIComponent("repo:" + repo + " is:issue is:open"),
  )
    .then(({ data }) => {
      if (!data.incomplete_results) $("#issues").textContent = format(data.total_count);
    })
    .catch(() => {});
}
$("#discuss").href = github + "/issues";
if (/^https?:$/.test(location.protocol)) {
  request(api + "/releases/latest")
    .then(release)
    .catch(() => {});
  request(api)
    .then(community)
    .catch(() => {});
}
