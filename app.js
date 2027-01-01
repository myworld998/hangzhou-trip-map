/* 杭州三日漫游与美食地图 · 高德互动地图逻辑 */
(function () {
  "use strict";

  const DATA = window.HZ_TRIP_DATA;
  const STORAGE_KEY = "hz_trip_2027_checked_food_v1";

  const COLOR_MAP = {
    day1: "#C83E2B",
    day2: "#0F766E",
    day3: "#B45309",
    food: "#D97706",
    hub: "#1E3A8A"
  };

  const state = {
    view: "all",       // all | day1 | day2 | day3 | food
    foodFilter: "all", // all | day1 | day2 | day3 | todo
    query: "",
    showFoodOnDay: true,
    isSatellite: false,
    selectedId: null,
    checkedFood: loadCheckedFood()
  };

  function loadCheckedFood() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveCheckedFood() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.checkedFood));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }

  // ===== Initialize Map with AMap (Gaode) GCJ-02 Official Tiles =====
  const map = L.map("map", {
    center: DATA.meta.center,
    zoom: DATA.meta.zoom,
    zoomControl: true,
    preferCanvas: true
  });

  const amapRoad = L.tileLayer(
    "https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}",
    {
      subdomains: ["1", "2", "3", "4"],
      maxZoom: 18,
      minZoom: 10,
      attribution: "© 高德地图"
    }
  );

  const amapSatImg = L.tileLayer(
    "https://webst0{s}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}",
    {
      subdomains: ["1", "2", "3", "4"],
      maxZoom: 18,
      minZoom: 10,
      attribution: "© 高德卫星"
    }
  );

  const amapSatLabel = L.tileLayer(
    "https://webst0{s}.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}",
    {
      subdomains: ["1", "2", "3", "4"],
      maxZoom: 18,
      minZoom: 10
    }
  );

  const satGroup = L.layerGroup([amapSatImg, amapSatLabel]);
  amapRoad.addTo(map);

  // Friendly tile error detection
  let tileErrorCount = 0;
  const tileStatusEl = document.getElementById("tile-status");
  amapRoad.on("tileerror", () => {
    tileErrorCount += 1;
    if (tileErrorCount >= 6) tileStatusEl.hidden = false;
  });
  amapRoad.on("tileload", () => {
    tileErrorCount = 0;
    tileStatusEl.hidden = true;
  });

  // ===== Build Polylines & Markers =====
  const routeLayers = {};
  DATA.days.forEach((day) => {
    const line = L.polyline(day.routeCoords, {
      color: day.color,
      weight: 4,
      opacity: 0.85,
      dashArray: day.id === "day2" ? "8 6" : null,
      lineCap: "round",
      lineJoin: "round"
    });
    line.bindTooltip(`${day.short} · ${day.title}`, { sticky: true });
    line.on("click", () => setView(day.id));
    routeLayers[day.id] = line;
  });

  const markersById = {};

  function buildPinIcon(place, isActive) {
    const isFood = place.category === "food";
    const isHub = place.category === "hub";
    const isChecked = isFood && Boolean(state.checkedFood[place.id]);
    const bg = isChecked ? "#15803D" : COLOR_MAP[place.day] || "#374151";

    let inner = escapeHtml(place.order);
    let cls = "hz-pin";
    if (isFood) {
      cls += " food-pin";
      inner = isChecked
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"></path><path d="M7 2v20"></path><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"></path></svg>';
    } else if (isHub) {
      cls += " hub-pin";
    }
    if (isActive) cls += " active-pin";

    return L.divIcon({
      className: "",
      html: `<div class="${cls}" style="background:${bg};">${inner}</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -14]
    });
  }

  function amapNavUrl(p) {
    const mode = p.day === "day1" ? "walk" : "bus";
    return `https://uri.amap.com/navigation?to=${p.lng},${p.lat},${encodeURIComponent(p.name)}&mode=${mode}&coordinate=gaode&callnative=1`;
  }

  function amapMarkerUrl(p) {
    return `https://uri.amap.com/marker?position=${p.lng},${p.lat}&name=${encodeURIComponent(p.name)}&coordinate=gaode&callnative=1`;
  }

  function buildPopupHtml(p) {
    const bg = COLOR_MAP[p.day] || "#374151";
    const badgeLabel =
      p.category === "food"
        ? p.cuisine
        : p.category === "hub"
        ? "行程枢纽"
        : `${p.day.toUpperCase()} · 第${p.order}站`;

    const metaLine =
      p.category === "food"
        ? `${escapeHtml(p.price)} · ${escapeHtml(p.hours)} · ${escapeHtml(p.address)}`
        : `${escapeHtml(p.time)} · ${escapeHtml(p.ticket)}`;

    const items =
      p.category === "food"
        ? [`必点推荐：${p.mustTry.join(" / ")}`]
        : p.highlights || [];

    const listHtml = items.map((x) => `<li>${escapeHtml(x)}</li>`).join("");

    return `
      <div class="pop-box">
        <div class="pop-head">
          <span class="pop-badge" style="background:${bg};">${escapeHtml(badgeLabel)}</span>
          <div class="pop-title">${escapeHtml(p.name)}</div>
        </div>
        <div class="pop-meta">${metaLine}</div>
        <ul class="pop-list">${listHtml}</ul>
        <div class="pop-tip">${escapeHtml(p.tips)}</div>
        <div class="pop-btns">
          <a class="pop-btn amap-go" href="${amapNavUrl(p)}" target="_blank" rel="noopener">高德导航去这里</a>
          <a class="pop-btn" href="${amapMarkerUrl(p)}" target="_blank" rel="noopener">高德看位置</a>
        </div>
      </div>
    `;
  }

  DATA.places.forEach((p) => {
    const m = L.marker([p.lat, p.lng], {
      icon: buildPinIcon(p, false),
      zIndexOffset: p.category === "hub" ? 300 : p.category === "food" ? 120 : 200
    });
    m.bindPopup(() => buildPopupHtml(p), { maxWidth: 300, autoPanPadding: [24, 24] });
    m.on("click", () => {
      selectPlace(p.id, false);
    });
    markersById[p.id] = m;
  });

  // ===== Filtering Logic =====
  function matchesQuery(p, q) {
    if (!q) return true;
    const hay = [
      p.name,
      p.area,
      p.address,
      p.cuisine,
      p.tips,
      p.source,
      ...(p.highlights || []),
      ...(p.mustTry || [])
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  }

  function getVisiblePlaces() {
    const q = state.query.trim().toLowerCase();
    return DATA.places.filter((p) => {
      if (!matchesQuery(p, q)) return false;

      if (state.view === "all") {
        if (p.category === "food" && !state.showFoodOnDay) return false;
        return true;
      }

      if (state.view === "food") {
        if (p.category !== "food") return false;
        if (state.foodFilter === "todo") return !state.checkedFood[p.id];
        if (state.foodFilter !== "all") return p.mealDay === state.foodFilter;
        return true;
      }

      // Specific day view: show hubs + day spots + optionally that day's food
      if (p.category === "hub") return true;
      if (p.day === state.view) return true;
      if (p.category === "food" && state.showFoodOnDay && p.mealDay === state.view) return true;
      return false;
    });
  }

  function syncMapLayers(visiblePlaces, shouldFit) {
    // Routes
    DATA.days.forEach((d) => {
      const showRoute = state.view === "all" || state.view === d.id;
      if (showRoute) {
        if (!map.hasLayer(routeLayers[d.id])) routeLayers[d.id].addTo(map);
      } else if (map.hasLayer(routeLayers[d.id])) {
        map.removeLayer(routeLayers[d.id]);
      }
    });

    // Markers
    const visibleSet = new Set(visiblePlaces.map((p) => p.id));
    DATA.places.forEach((p) => {
      const m = markersById[p.id];
      if (visibleSet.has(p.id)) {
        m.setIcon(buildPinIcon(p, state.selectedId === p.id));
        if (!map.hasLayer(m)) m.addTo(map);
      } else if (map.hasLayer(m)) {
        map.removeLayer(m);
      }
    });

    if (shouldFit && visiblePlaces.length > 0) {
      const focusPlaces =
        state.view === "day1" || state.view === "day2" || state.view === "day3"
          ? visiblePlaces.filter((p) => p.day === state.view && p.order !== "备")
          : visiblePlaces;
      const pts = (focusPlaces.length ? focusPlaces : visiblePlaces).map((p) => [p.lat, p.lng]);
      if (pts.length > 0) {
        const bounds = L.latLngBounds(pts);
        const isMobile = window.innerWidth <= 820;
        map.fitBounds(bounds, {
          paddingTopLeft: [36, 52],
          paddingBottomRight: isMobile ? [36, Math.round(window.innerHeight * 0.44)] : [36, 44],
          maxZoom: 16
        });
      }
    }
  }

  // ===== Render Sidebar =====
  const briefEl = document.getElementById("day-brief");
  const listEl = document.getElementById("place-list");
  const foodFiltersEl = document.getElementById("food-filters");

  function renderBrief() {
    if (state.view === "all") {
      const checkedCount = Object.values(state.checkedFood).filter(Boolean).length;
      const rowsHtml = DATA.days
        .map(
          (d) => `
          <button type="button" class="overview-row" data-jump-day="${d.id}">
            <div class="ov-left">
              <span class="ov-dot" style="background:${d.color};"></span>
              <div style="min-width:0;">
                <div class="ov-title">${escapeHtml(d.short)} · ${escapeHtml(d.date)} · ${escapeHtml(d.title)}</div>
                <div class="ov-sub">${escapeHtml(d.subtitle)}</div>
              </div>
            </div>
            <span class="ov-temp">${escapeHtml(d.weather.split(" ")[1] || d.weather)}</span>
          </button>`
        )
        .join("");

      briefEl.innerHTML = `
        <div class="brief-box">
          <div class="brief-head">
            <span class="brief-title">三日总览与寒潮晴日策略</span>
            <span class="brief-weather">已打卡美食 ${checkedCount}/12</span>
          </div>
          <p class="brief-desc">整合 10 篇小红书实拍攻略：1/1 下午接老城宋韵蓝调、1/2 上午抢看九溪红枫接 12:00 灵隐免票预约、1/3 上午走西湖晚秋封神线后 14:22 返沪。</p>
          <div class="overview-rows">${rowsHtml}</div>
        </div>
      `;

      briefEl.querySelectorAll("[data-jump-day]").forEach((btn) => {
        btn.addEventListener("click", () => setView(btn.dataset.jumpDay));
      });
      return;
    }

    if (state.view === "food") {
      const checkedCount = Object.values(state.checkedFood).filter(Boolean).length;
      briefEl.innerHTML = `
        <div class="brief-box">
          <div class="brief-head">
            <span class="brief-title">杭州精选美食清单（12 家）</span>
            <span class="brief-weather">已打卡 ${checkedCount}/12</span>
          </div>
          <p class="brief-desc">完整收录 in77 周边 9 家口碑店、南宋御街薯神、灵隐十方苑素面与武林菊英面店。点击卡片在地图定位，并可随时勾选打卡。</p>
        </div>
      `;
      return;
    }

    const day = DATA.days.find((d) => d.id === state.view);
    if (!day) {
      briefEl.innerHTML = "";
      return;
    }

    briefEl.innerHTML = `
      <div class="brief-box">
        <div class="brief-head">
          <span class="brief-title">${escapeHtml(day.date)} · ${escapeHtml(day.title)}</span>
          <span class="brief-weather">${escapeHtml(day.weather)}</span>
        </div>
        <p class="brief-desc">${escapeHtml(day.summary)}</p>
        <div class="brief-alert">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
          <span>${escapeHtml(day.alert)}</span>
        </div>
      </div>
    `;
  }

  function renderPlaceCard(p) {
    const isFood = p.category === "food";
    const isChecked = isFood && Boolean(state.checkedFood[p.id]);
    const badgeColor = isChecked ? "#15803D" : COLOR_MAP[p.day] || "#374151";
    const badgeText = isFood ? (isChecked ? "已" : "食") : p.order;
    const isSelected = state.selectedId === p.id;

    const meta = isFood
      ? `${p.cuisine} · ${p.price} · ${p.area}`
      : `${p.time} · ${p.ticket}`;

    const summary = isFood ? p.tips : (p.highlights && p.highlights[0]) || p.tips;
    const dishesHtml = isFood
      ? `<div class="item-dishes"><strong>必点：</strong>${escapeHtml(p.mustTry.join(" / "))}</div>`
      : "";

    const checkBtnHtml = isFood
      ? `<button type="button" class="mini-link ${isChecked ? "checked" : ""}" data-toggle-check="${p.id}">${isChecked ? "已打卡" : "标已吃"}</button>`
      : "";

    return `
      <article class="place-item ${isSelected ? "selected" : ""}" data-place-id="${p.id}">
        <div class="item-top">
          <div class="item-title-row">
            <span class="item-badge" style="background:${badgeColor};">${escapeHtml(badgeText)}</span>
            <h3 class="item-name">${escapeHtml(p.name)}</h3>
          </div>
        </div>
        <div class="item-meta">${escapeHtml(meta)}</div>
        <p class="item-summary">${escapeHtml(summary)}</p>
        ${dishesHtml}
        <div class="item-footer">
          <span class="item-source">${escapeHtml(p.source)}</span>
          <div class="item-actions">
            ${checkBtnHtml}
            <a class="mini-link nav-primary" href="${amapNavUrl(p)}" target="_blank" rel="noopener" data-stop-card="1">高德导航</a>
          </div>
        </div>
      </article>
    `;
  }

  function renderList(visiblePlaces) {
    if (visiblePlaces.length === 0) {
      listEl.innerHTML = '<div class="empty-state">未找到匹配的景点或美食，换个关键词试试。</div>';
      return;
    }

    const sections = [];
    if (state.view === "food") {
      sections.push({ label: `匹配美食 (${visiblePlaces.length} 家)`, items: visiblePlaces });
    } else if (state.view === "all") {
      const hubs = visiblePlaces.filter((p) => p.category === "hub");
      const d1 = visiblePlaces.filter((p) => p.day === "day1");
      const d2 = visiblePlaces.filter((p) => p.day === "day2");
      const d3 = visiblePlaces.filter((p) => p.day === "day3");
      const foods = visiblePlaces.filter((p) => p.category === "food");
      if (hubs.length) sections.push({ label: "住宿与高铁枢纽", items: hubs });
      if (d1.length) sections.push({ label: "Day 1 · 1/1 老城宋韵", items: d1 });
      if (d2.length) sections.push({ label: "Day 2 · 1/2 九溪红枫 + 灵隐三寺", items: d2 });
      if (d3.length) sections.push({ label: "Day 3 · 1/3 西湖晚秋 + 返程", items: d3 });
      if (foods.length) sections.push({ label: `全城精选美食 (${foods.length} 家)`, items: foods });
    } else {
      const spots = visiblePlaces.filter((p) => p.day === state.view);
      const foods = visiblePlaces.filter((p) => p.category === "food");
      const hubs = visiblePlaces.filter((p) => p.category === "hub");
      if (spots.length) sections.push({ label: `当日顺序站点 (${spots.length} 处)`, items: spots });
      if (foods.length) sections.push({ label: `当日顺路美食 (${foods.length} 家)`, items: foods });
      if (hubs.length) sections.push({ label: "住宿与枢纽", items: hubs });
    }

    listEl.innerHTML = sections
      .map(
        (sec) => `
        <div class="group-heading"><span>${escapeHtml(sec.label)}</span></div>
        ${sec.items.map(renderPlaceCard).join("")}
      `
      )
      .join("");

    // Bind item clicks
    listEl.querySelectorAll(".place-item").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest("[data-stop-card]") || e.target.closest("[data-toggle-check]")) return;
        selectPlace(card.dataset.placeId, true);
      });
    });

    // Bind food check toggles
    listEl.querySelectorAll("[data-toggle-check]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.dataset.toggleCheck;
        state.checkedFood[id] = !state.checkedFood[id];
        saveCheckedFood();
        render(false);
      });
    });
  }

  function selectPlace(id, fly) {
    state.selectedId = id;
    const p = DATA.places.find((x) => x.id === id);
    if (!p) return;

    // Refresh pin active rings
    DATA.places.forEach((x) => {
      if (map.hasLayer(markersById[x.id])) {
        markersById[x.id].setIcon(buildPinIcon(x, x.id === id));
      }
    });

    // Highlight card
    listEl.querySelectorAll(".place-item").forEach((el) => {
      el.classList.toggle("selected", el.dataset.placeId === id);
    });

    if (fly) {
      if (window.innerWidth <= 820) {
        setSheetState("collapsed");
      }
      map.flyTo([p.lat, p.lng], Math.max(map.getZoom(), 15), { duration: 0.45 });
      setTimeout(() => {
        if (map.hasLayer(markersById[id])) markersById[id].openPopup();
      }, 280);
    } else {
      const card = listEl.querySelector(`.place-item[data-place-id="${id}"]`);
      if (card) card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function render(shouldFit) {
    foodFiltersEl.hidden = state.view !== "food";
    const visiblePlaces = getVisiblePlaces();
    renderBrief();
    renderList(visiblePlaces);
    syncMapLayers(visiblePlaces, shouldFit);
  }

  function setView(view) {
    state.view = view;
    document.querySelectorAll(".day-tab").forEach((tab) => {
      const active = tab.dataset.view === view;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.getElementById("panel-scroll").scrollTop = 0;
    render(true);
  }

  // ===== Event Bindings =====
  document.querySelectorAll(".day-tab").forEach((tab) => {
    tab.addEventListener("click", () => setView(tab.dataset.view));
  });

  document.querySelectorAll(".sub-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.foodFilter = chip.dataset.foodFilter;
      document.querySelectorAll(".sub-chip").forEach((c) => {
        c.classList.toggle("active", c === chip);
      });
      render(true);
    });
  });

  const searchInput = document.getElementById("search-input");
  const searchClear = document.getElementById("search-clear");
  searchInput.addEventListener("input", () => {
    state.query = searchInput.value;
    searchClear.hidden = !state.query;
    render(false);
  });
  searchClear.addEventListener("click", () => {
    searchInput.value = "";
    state.query = "";
    searchClear.hidden = true;
    render(true);
  });

  // Layer Switch (Road vs Satellite)
  const btnLayer = document.getElementById("btn-layer");
  const btnLayerLabel = document.getElementById("btn-layer-label");
  btnLayer.addEventListener("click", () => {
    state.isSatellite = !state.isSatellite;
    btnLayer.setAttribute("aria-pressed", state.isSatellite ? "true" : "false");
    if (state.isSatellite) {
      map.removeLayer(amapRoad);
      satGroup.addTo(map);
      btnLayerLabel.textContent = "标准图";
    } else {
      map.removeLayer(satGroup);
      amapRoad.addTo(map);
      btnLayerLabel.textContent = "卫星图";
    }
  });

  // Toggle Food Pins on Day Views
  const btnFood = document.getElementById("btn-toggle-food");
  btnFood.addEventListener("click", () => {
    state.showFoodOnDay = !state.showFoodOnDay;
    btnFood.setAttribute("aria-pressed", state.showFoodOnDay ? "true" : "false");
    render(false);
  });

  // Fit Bounds Button
  document.getElementById("btn-fit").addEventListener("click", () => {
    render(true);
  });

  // ===== Mobile Bottom Sheet State Machine =====
  const panelEl = document.getElementById("panel");
  const sheetToggle = document.getElementById("sheet-toggle");
  const sheetHint = document.getElementById("sheet-hint");
  const SHEET_ORDER = ["collapsed", "half", "expanded"];

  function setSheetState(next) {
    panelEl.dataset.sheet = next;
    sheetHint.textContent =
      next === "collapsed"
        ? "点此展开行程与美食清单"
        : next === "half"
        ? "点此全屏查看 · 向下收起看地图"
        : "点此收起以浏览地图";
  }

  sheetToggle.addEventListener("click", () => {
    const cur = panelEl.dataset.sheet || "half";
    const next = cur === "expanded" ? "collapsed" : SHEET_ORDER[(SHEET_ORDER.indexOf(cur) + 1) % SHEET_ORDER.length];
    setSheetState(next);
  });

  // Touch drag gesture on sheet handle
  let touchStartY = null;
  sheetToggle.addEventListener("touchstart", (e) => {
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  sheetToggle.addEventListener("touchend", (e) => {
    if (touchStartY === null) return;
    const dy = e.changedTouches[0].clientY - touchStartY;
    touchStartY = null;
    if (Math.abs(dy) < 28) return;
    const cur = panelEl.dataset.sheet || "half";
    if (dy < 0) {
      setSheetState(cur === "collapsed" ? "half" : "expanded");
    } else {
      setSheetState(cur === "expanded" ? "half" : "collapsed");
    }
  }, { passive: true });

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Initial render
  setSheetState("half");
  render(true);
})();
