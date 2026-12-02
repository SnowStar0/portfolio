(() => {
  "use strict";

  const state = {
    data: null,
    category: "全部",
    media: "all",
    query: "",
    filtered: [],
    currentCode: null,
    lbShots: [],
    lbIdx: 0,
    hls: null,
  };

  const $ = (sel) => document.querySelector(sel);

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDur(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, "0")}`;
  }

  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add("hidden"), 2200);
  }

  async function copyText(txt, okMsg) {
    try {
      await navigator.clipboard.writeText(txt);
      showToast(okMsg);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast(okMsg);
    }
  }

  function initTheme() {
    const saved = localStorage.getItem("portfolio-theme");
    const theme = saved || "light";
    document.documentElement.setAttribute("data-theme", theme);
    $("#theme-icon").textContent = theme === "dark" ? "☀️" : "🌙";
    $("#theme-toggle").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("portfolio-theme", next);
      $("#theme-icon").textContent = next === "dark" ? "☀️" : "🌙";
    });
  }

  function renderCard(p) {
    const hasVideo = p.videos && p.videos.length > 0;
    const hasShots = p.shots && p.shots.length > 0;

    let thumbHtml = "";
    if (hasVideo) {
      const cover = p.videos[0].poster || (hasShots ? p.shots[0].src : "");
      const badgeText = p.videos.length > 1
        ? `🎬 ${p.videos.length} 段完整视频 · ${fmtDur(p.videos[0].out_dur)}`
        : `🎬 完整实机 · ${fmtDur(p.videos[0].out_dur)}`;
      thumbHtml = `
        <div class="p-thumb">
          <img src="${esc(cover)}" alt="${esc(p.name)}" loading="lazy">
          <div class="p-play-overlay">
            <span class="p-play-btn" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>
            </span>
          </div>
          <span class="p-media-badge is-video">${esc(badgeText)}</span>
          ${p.award ? `<span class="p-award-ribbon">🏆 获奖作品</span>` : ""}
        </div>`;
    } else if (hasShots) {
      thumbHtml = `
        <div class="p-thumb">
          <img src="${esc(p.shots[0].src)}" alt="${esc(p.name)}" loading="lazy">
          <span class="p-media-badge">🖼️ 高清图集 · ${p.shots.length} 张</span>
          ${p.award ? `<span class="p-award-ribbon">🏆 获奖作品</span>` : ""}
        </div>`;
    } else {
      const metrics = (p.scale || []).slice(0, 3).map((s) => `<span class="bp-metric">${esc(s[0])}：${esc(s[1])}</span>`).join("");
      thumbHtml = `
        <div class="p-thumb">
          <div class="p-blueprint">
            <div class="bp-top">
              <span class="bp-code">${esc(p.code)} · ${esc(p.category.split("、")[0])}</span>
              <span class="bp-kind">📄 方案与架构</span>
            </div>
            <div class="bp-mid">${esc(p.subtitle || p.name)}</div>
            <div class="bp-metrics">${metrics}</div>
          </div>
        </div>`;
    }

    const tags = (p.tech_stack || []).slice(0, 4).map((t) => `<span class="tag">${esc(t)}</span>`).join("");

    return `
      <article class="p-card" data-code="${esc(p.code)}" tabindex="0" role="button" aria-label="查看项目 ${esc(p.name)}">
        ${thumbHtml}
        <div class="p-body">
          <div class="p-meta">
            <div class="p-meta-left">
              <span class="code-tag">${esc(p.code)}</span>
              <span class="role-chip">${esc(p.role_badge)}</span>
            </div>
            <span class="p-period">${esc(p.period)}</span>
          </div>
          <h3 class="p-title">${esc(p.name)}</h3>
          <p class="p-summary">${esc(p.summary)}</p>
          <div class="p-tags">${tags}</div>
        </div>
      </article>`;
  }

  function renderHero(data) {
    $("#hero-bio").textContent = data.profile.bio;
    const nVid = data.projects.filter((p) => p.media_type === "video").length;
    const nImg = data.projects.filter((p) => p.media_type === "shots").length;
    const nClips = data.projects.reduce((acc, p) => acc + (p.videos ? p.videos.length : 0), 0);

    const stats = [
      { val: `${data.projects.length}`, lbl: "完整归档项目" },
      { val: `${nVid}`, lbl: `含实机视频 (${nClips}段)` },
      { val: `${nVid + nImg}`, lbl: "视频 / 高清图集" },
      { val: "CCVR", lbl: "全国总决赛三等奖" },
    ];
    $("#hero-stats").innerHTML = stats
      .map((s) => `<div class="stat-tile"><div class="stat-val">${esc(s.val)}</div><div class="stat-lbl">${esc(s.lbl)}</div></div>`)
      .join("");

    $("#footer-updated").textContent = `更新于 ${data.generated_at}`;
    $("#copy-email-btn").addEventListener("click", (e) => {
      copyText(e.currentTarget.dataset.email, "已复制邮箱 snowstar00@outlook.com");
    });
  }

  function renderFeatured(data) {
    const byCode = Object.fromEntries(data.projects.map((p) => [p.code, p]));
    const list = data.featured_codes.map((c) => byCode[c]).filter(Boolean);
    $("#featured-grid").innerHTML = list.map(renderCard).join("");
  }

  function renderFilters(data) {
    const counts = { "全部": data.projects.length };
    for (const p of data.projects) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    const cats = ["全部", ...data.categories];
    $("#category-tabs").innerHTML = cats
      .map((c) => `<button type="button" class="tab-btn ${c === state.category ? "active" : ""}" data-cat="${esc(c)}">${esc(c)} (${counts[c] || 0})</button>`)
      .join("");

    const nVid = data.projects.filter((p) => p.media_type === "video").length;
    const nShots = data.projects.filter((p) => p.media_type === "shots").length;
    const nText = data.projects.filter((p) => p.media_type === "text").length;
    const mediaOpts = [
      { id: "all", label: `全部素材 (${data.projects.length})` },
      { id: "video", label: `🎬 实机视频 (${nVid})` },
      { id: "shots", label: `🖼️ 截图展示 (${nShots})` },
      { id: "text", label: `📄 方案与文字 (${nText})` },
    ];
    $("#media-filters").innerHTML = mediaOpts
      .map((m) => `<button type="button" class="media-pill ${m.id === state.media ? "active" : ""}" data-media="${m.id}">${m.label}</button>`)
      .join("");

    $("#category-tabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".tab-btn");
      if (!btn) return;
      state.category = btn.dataset.cat;
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      applyFilters();
    });

    $("#media-filters").addEventListener("click", (e) => {
      const btn = e.target.closest(".media-pill");
      if (!btn) return;
      state.media = btn.dataset.media;
      document.querySelectorAll(".media-pill").forEach((b) => b.classList.toggle("active", b === btn));
      applyFilters();
    });

    $("#search-input").addEventListener("input", (e) => {
      state.query = e.target.value.trim().toLowerCase();
      applyFilters();
    });

    $("#reset-filters-btn").addEventListener("click", () => {
      state.category = "全部";
      state.media = "all";
      state.query = "";
      $("#search-input").value = "";
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.cat === "全部"));
      document.querySelectorAll(".media-pill").forEach((b) => b.classList.toggle("active", b.dataset.media === "all"));
      applyFilters();
    });
  }

  function applyFilters() {
    const q = state.query;
    state.filtered = state.data.projects.filter((p) => {
      if (state.category !== "全部" && p.category !== state.category) return false;
      if (state.media !== "all" && p.media_type !== state.media) return false;
      if (q) {
        const hay = [
          p.code, p.name, p.subtitle, p.category, p.summary, p.role_badge,
          ...(p.tech_stack || []), ...(p.modules || []), ...(p.highlights || []),
        ].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $("#project-count-badge").textContent = state.filtered.length;
    if (state.filtered.length === 0) {
      $("#projects-grid").innerHTML = "";
      $("#empty-state").classList.remove("hidden");
    } else {
      $("#empty-state").classList.add("hidden");
      $("#projects-grid").innerHTML = state.filtered.map(renderCard).join("");
    }
  }

  function renderSkills(data) {
    $("#awards-row").innerHTML = data.awards
      .map((a) => `
        <div class="award-card">
          <div class="award-top">
            <span class="award-title">🏆 ${esc(a.title)}</span>
            <span class="pill pill-gold">${esc(a.date)}</span>
          </div>
          <p class="award-note">${esc(a.note)}</p>
        </div>`)
      .join("");

    $("#skills-grid").innerHTML = data.skills
      .map((dom) => `
        <div class="skill-card">
          <h3>${esc(dom.domain)}</h3>
          <p class="skill-desc">${esc(dom.desc)}</p>
          <ul class="skill-list">
            ${dom.items.map((it) => `
              <li class="skill-item">
                <span>${esc(it.name)}</span>
                <span class="skill-level">${esc(it.level)}</span>
              </li>`).join("")}
          </ul>
        </div>`)
      .join("");
  }

  function destroyHls() {
    if (state.hls) {
      try {
        state.hls.destroy();
      } catch {}
      state.hls = null;
    }
  }

  function attachVideoSource(videoEl, srcUrl, autoPlay = false) {
    destroyHls();
    if (!videoEl || !srcUrl) return;
    const isHls = /\.m3u8(\?|$)/i.test(srcUrl);
    if (isHls) {
      if (window.Hls && window.Hls.isSupported()) {
        const hls = new window.Hls({
          startPosition: -1,
          maxBufferLength: 30,
          maxMaxBufferLength: 60,
        });
        state.hls = hls;
        hls.loadSource(srcUrl);
        hls.attachMedia(videoEl);
        if (autoPlay) {
          hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
            videoEl.play().catch(() => {});
          });
        }
        return;
      }
      if (videoEl.canPlayType("application/vnd.apple.mpegurl")) {
        videoEl.src = srcUrl;
        videoEl.load();
        if (autoPlay) videoEl.play().catch(() => {});
        return;
      }
    }
    videoEl.src = srcUrl;
    videoEl.load();
    if (autoPlay) videoEl.play().catch(() => {});
  }

  function stopModalVideo() {
    destroyHls();
    const v = document.getElementById("modal-video");
    if (v) {
      v.pause();
      v.removeAttribute("src");
      v.load();
    }
  }

  function buildMediaStage(p) {
    const stage = $("#modal-media-stage");
    const hasVideo = p.videos && p.videos.length > 0;
    const hasShots = p.shots && p.shots.length > 0;

    if (hasVideo) {
      const first = p.videos[0];
      const clipTabs = p.videos.length > 1
        ? `<div class="clip-tabs" id="clip-tabs">
            ${p.videos.map((v, i) => `
              <button type="button" class="clip-tab ${i === 0 ? "active" : ""}" data-clip-idx="${i}">
                ▶ ${esc(v.label)}
              </button>`).join("")}
          </div>`
        : "";

      const shotsGallery = hasShots
        ? `<div class="gallery-section">
            <div class="gallery-label">实机截图（点击放大查看，共 ${p.shots.length} 张）</div>
            <div class="thumb-strip">
              ${p.shots.map((s, idx) => `
                <button type="button" class="thumb-item" data-lb-idx="${idx}">
                  <img src="${esc(s.src)}" alt="${esc(s.caption)}" loading="lazy">
                  <div class="thumb-cap">${esc(s.caption)}</div>
                </button>`).join("")}
            </div>
          </div>`
        : "";

      stage.innerHTML = `
        <div class="video-shell">
          <video id="modal-video" controls playsinline preload="metadata" poster="${esc(first.poster)}"></video>
          <div class="video-caption-bar">
            <span id="video-caption-text">▶ ${esc(first.label)}</span>
            <span id="video-meta-text">完整实机 · ${fmtDur(first.out_dur)} · ${esc(first.wh)} · ${first.size_mb} MB</span>
          </div>
        </div>
        ${clipTabs}
        ${shotsGallery}`;

      attachVideoSource($("#modal-video"), first.video, false);

      if (p.videos.length > 1) {
        $("#clip-tabs").addEventListener("click", (e) => {
          const btn = e.target.closest(".clip-tab");
          if (!btn) return;
          const idx = Number(btn.dataset.clipIdx);
          const clip = p.videos[idx];
          const vid = $("#modal-video");
          vid.pause();
          vid.poster = clip.poster;
          attachVideoSource(vid, clip.video, true);
          $("#video-caption-text").textContent = `▶ ${clip.label}`;
          $("#video-meta-text").textContent = `完整实机 · ${fmtDur(clip.out_dur)} · ${clip.wh} · ${clip.size_mb} MB`;
          document.querySelectorAll(".clip-tab").forEach((b) => b.classList.toggle("active", b === btn));
        });
      }

      if (hasShots) {
        stage.querySelectorAll("[data-lb-idx]").forEach((btn) => {
          btn.addEventListener("click", () => openLightbox(p.shots, Number(btn.dataset.lbIdx)));
        });
      }
      return;
    }

    if (hasShots) {
      const first = p.shots[0];
      stage.innerHTML = `
        <div class="gallery-hero">
          <div class="gallery-hero-img-wrap" id="gallery-hero-wrap" title="点击放大查看原图">
            <img id="gallery-hero-img" src="${esc(first.src)}" alt="${esc(first.caption)}">
          </div>
          <div class="gallery-hero-cap">
            <span id="gallery-hero-cap-text">${esc(first.caption)}</span>
            <button type="button" class="btn btn-sm btn-outline" id="gallery-zoom-btn">🔍 全屏看大图</button>
          </div>
        </div>
        ${p.shots.length > 1 ? `
          <div class="thumb-strip" id="gallery-thumbs">
            ${p.shots.map((s, idx) => `
              <button type="button" class="thumb-item ${idx === 0 ? "active" : ""}" data-gal-idx="${idx}">
                <img src="${esc(s.src)}" alt="${esc(s.caption)}" loading="lazy">
                <div class="thumb-cap">${esc(s.caption)}</div>
              </button>`).join("")}
          </div>` : ""}`;

      let activeIdx = 0;
      const openCur = () => openLightbox(p.shots, activeIdx);
      $("#gallery-hero-wrap").addEventListener("click", openCur);
      $("#gallery-zoom-btn").addEventListener("click", openCur);

      const thumbs = $("#gallery-thumbs");
      if (thumbs) {
        thumbs.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-gal-idx]");
          if (!btn) return;
          activeIdx = Number(btn.dataset.galIdx);
          const shot = p.shots[activeIdx];
          $("#gallery-hero-img").src = shot.src;
          $("#gallery-hero-img").alt = shot.caption;
          $("#gallery-hero-cap-text").textContent = shot.caption;
          thumbs.querySelectorAll(".thumb-item").forEach((b) => b.classList.toggle("active", b === btn));
        });
      }
      return;
    }

    // Text-only graceful presentation
    stage.innerHTML = `
      <div class="text-stage-banner">
        <div>
          <strong>📄 方案文档 / 工程架构项目</strong>
          <p>本项目以完整策划案、自动化脚本或工程运维体系为主，下方已整理完整模块拆解、实现思路与量化交付物。</p>
        </div>
        ${p.external_url ? `<a class="btn btn-primary btn-sm" href="${esc(p.external_url)}" target="_blank" rel="noopener noreferrer">访问线上站点 →</a>` : ""}
      </div>`;
  }

  function openProject(code, updateHash = true) {
    const list = state.filtered.length ? state.filtered : state.data.projects;
    const p = state.data.projects.find((x) => x.code === code);
    if (!p) return;

    stopModalVideo();
    state.currentCode = code;

    $("#modal-code").textContent = p.code;
    $("#modal-category").textContent = p.category;
    $("#modal-period").textContent = p.period;
    $("#modal-title").textContent = p.name;
    $("#modal-subtitle").textContent = p.subtitle || "";

    const badges = [];
    badges.push(`<span class="pill pill-accent">${esc(p.role_badge)}</span>`);
    if (p.award) badges.push(`<span class="pill pill-gold">🏆 ${esc(p.award)}</span>`);
    if (p.videos && p.videos.length) badges.push(`<span class="pill pill-green">🎬 在线实机视频</span>`);
    $("#modal-badges").innerHTML = badges.join("");

    buildMediaStage(p);

    $("#modal-role-card").innerHTML = `
      <h4>我的职责与协作方式</h4>
      <p class="prose">${esc(p.role_detail)}</p>`;

    $("#modal-summary").textContent = p.summary;
    $("#modal-story").textContent = p.story || "";
    $("#modal-story").classList.toggle("hidden", !p.story);

    $("#modal-hard").textContent = p.hard || "";
    $("#modal-hard-card").classList.toggle("hidden", !p.hard);

    $("#modal-modules").innerHTML = (p.modules || []).map((m) => `<li>${esc(m)}</li>`).join("");
    $("#modal-highlights").innerHTML = (p.highlights || []).map((h) => `<li>${esc(h)}</li>`).join("");

    const scaleItems = p.scale || [];
    $("#modal-scale-card").classList.toggle("hidden", scaleItems.length === 0);
    $("#modal-scale").innerHTML = scaleItems
      .map((s) => `<div class="scale-row"><span class="scale-k">${esc(s[0])}</span><span class="scale-v">${esc(s[1])}</span></div>`)
      .join("");

    $("#modal-tech").innerHTML = (p.tech_stack || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("");

    if (p.external_url) {
      $("#modal-links-card").classList.remove("hidden");
      $("#modal-links").innerHTML = `<a class="btn btn-primary btn-sm" href="${esc(p.external_url)}" target="_blank" rel="noopener noreferrer">${esc(p.external_label || p.external_url)} ↗</a>`;
    } else {
      $("#modal-links-card").classList.add("hidden");
    }

    const idx = list.findIndex((x) => x.code === code);
    const navList = idx >= 0 ? list : state.data.projects;
    const pos = navList.findIndex((x) => x.code === code);
    $("#modal-pos").textContent = `${pos + 1} / ${navList.length}`;
    $("#modal-prev").onclick = () => openProject(navList[(pos - 1 + navList.length) % navList.length].code);
    $("#modal-next").onclick = () => openProject(navList[(pos + 1) % navList.length].code);

    $("#modal-body").scrollTop = 0;
    $("#project-modal").classList.remove("hidden");
    document.body.classList.add("modal-open");

    if (updateHash) {
      history.replaceState(null, "", `#${code}`);
    }
  }

  function closeModal() {
    stopModalVideo();
    $("#project-modal").classList.add("hidden");
    document.body.classList.remove("modal-open");
    state.currentCode = null;
    if (location.hash && /^#P\d{2}$/i.test(location.hash)) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  function openLightbox(shots, idx) {
    state.lbShots = shots;
    state.lbIdx = idx;
    updateLightbox();
    $("#lightbox").classList.remove("hidden");
  }

  function updateLightbox() {
    const s = state.lbShots[state.lbIdx];
    $("#lb-img").src = s.src;
    $("#lb-img").alt = s.caption;
    $("#lb-cap").textContent = `${state.lbIdx + 1} / ${state.lbShots.length} · ${s.caption}`;
    const multi = state.lbShots.length > 1;
    $("#lb-prev").classList.toggle("hidden", !multi);
    $("#lb-next").classList.toggle("hidden", !multi);
  }

  function closeLightbox() {
    $("#lightbox").classList.add("hidden");
  }

  function bindGlobalEvents() {
    document.addEventListener("click", (e) => {
      const card = e.target.closest(".p-card");
      if (card) {
        openProject(card.dataset.code);
        return;
      }
      if (e.target.closest("[data-close-modal]")) {
        closeModal();
        return;
      }
      if (e.target.closest("[data-close-lightbox]")) {
        closeLightbox();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && document.activeElement?.classList.contains("p-card")) {
        openProject(document.activeElement.dataset.code);
        return;
      }
      if (!$("#lightbox").classList.contains("hidden")) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft" && state.lbShots.length > 1) {
          state.lbIdx = (state.lbIdx - 1 + state.lbShots.length) % state.lbShots.length;
          updateLightbox();
        } else if (e.key === "ArrowRight" && state.lbShots.length > 1) {
          state.lbIdx = (state.lbIdx + 1) % state.lbShots.length;
          updateLightbox();
        }
        return;
      }
      if (!$("#project-modal").classList.contains("hidden") && e.key === "Escape") {
        closeModal();
      }
    });

    $("#lb-prev").addEventListener("click", () => {
      state.lbIdx = (state.lbIdx - 1 + state.lbShots.length) % state.lbShots.length;
      updateLightbox();
    });
    $("#lb-next").addEventListener("click", () => {
      state.lbIdx = (state.lbIdx + 1) % state.lbShots.length;
      updateLightbox();
    });

    $("#copy-link-btn").addEventListener("click", () => {
      if (!state.currentCode) return;
      const url = `${location.origin}${location.pathname}#${state.currentCode}`;
      copyText(url, `已复制项目直达链接（#${state.currentCode}）`);
    });
  }

  async function boot() {
    initTheme();
    bindGlobalEvents();
    const res = await fetch("data/portfolio.json", { cache: "no-cache" });
    const data = await res.json();
    state.data = data;
    state.filtered = data.projects;

    renderHero(data);
    renderFeatured(data);
    renderFilters(data);
    applyFilters();
    renderSkills(data);

    const m = location.hash.match(/^#(P\d{2})$/i);
    if (m) {
      openProject(m[1].toUpperCase(), false);
    }
  }

  boot().catch((err) => {
    console.error("Failed to load portfolio:", err);
    $("#projects-grid").innerHTML = `<div class="empty-state">作品集数据加载失败，请通过 HTTP 服务或 GitHub Pages 打开本页面。</div>`;
  });
})();
