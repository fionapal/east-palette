// East Palette — Application Controller
(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return document.querySelectorAll(sel); };

  var LS_COLORS = 'east_palette_colors';
  var FAMILIES = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Neutral'];
  var EMOTIONS = ['calm', 'fresh', 'elegant', 'bold', 'intimate', 'dramatic'];

  // DOM
  var btnSelect = $('#btn-select-photo');
  var fileInput = $('#file-input');
  var photoPrompt = $('#photo-prompt');
  var photoResult = $('#photo-result');
  var photoImage = $('#photo-image');
  var photoPin = $('#photo-pin');
  var swatchPreview = $('#swatch-preview');
  var candidates = $('#candidates');
  var candidateList = $('#candidate-list');
  var photoMessage = $('#photo-message');
  var familyTabs = $('#family-tabs');
  var colorGrid = $('#color-grid');
  var mineGrid = $('#mine-grid');
  var mineEmpty = $('#mine-empty');
  var harmonyHero = $('#harmony-hero');
  var emotionFilters = $('#emotion-filters');
  var harmonyGroups = $('#harmony-groups');
  var btnBack = $('#btn-back');
  var viewPhoto = $('#view-photo');
  var viewBrowse = $('#view-browse');
  var viewHarmony = $('#view-harmony');
  var viewMine = $('#view-mine');

  var currentPhotoHex = null;
  var currentHarmonyColor = null;
  var currentEmotionFilter = 'all';
  var pinDragging = false;

  // SW
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  // =========================================================================
  // Navigation
  // =========================================================================
  function switchView(name) {
    [viewPhoto, viewBrowse, viewHarmony, viewMine].forEach(function (v) { v.classList.remove('active'); });
    $$('.tab').forEach(function (t) { t.classList.remove('active'); });
    if (name === 'photo') { viewPhoto.classList.add('active'); $('.tab[data-view="photo"]').classList.add('active'); }
    else if (name === 'browse') { viewBrowse.classList.add('active'); $('.tab[data-view="browse"]').classList.add('active'); if (!familyTabs.hasChildNodes()) initBrowse(); }
    else if (name === 'mine') { viewMine.classList.add('active'); $('.tab[data-view="mine"]').classList.add('active'); renderMyColors(); }
    else if (name === 'harmony') { viewHarmony.classList.add('active'); }
  }

  $$('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () { switchView(tab.dataset.view); });
  });

  btnBack.addEventListener('click', function () {
    var activeTab = document.querySelector('.tab.active');
    switchView(activeTab ? activeTab.dataset.view : 'photo');
  });

  // =========================================================================
  // Photo Match
  // =========================================================================
  btnSelect.addEventListener('click', function () { fileInput.click(); });

  fileInput.addEventListener('change', function (e) {
    var file = e.target.files[0];
    if (!file) return;
    if (!file.type.match(/image\//)) { photoMessage.textContent = 'Please select an image file.'; return; }
    photoMessage.textContent = '';
    var reader = new FileReader();
    reader.onload = function (ev) {
      photoImage.onload = function () { processPhoto(); };
      photoImage.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  function processPhoto() {
    photoPrompt.classList.add('hidden');
    photoResult.classList.remove('hidden');
    candidates.classList.add('hidden');
    var dominant = ColorEngine.extractDominantColor(photoImage);
    currentPhotoHex = dominant.hex;
    photoPin.style.left = '50%'; photoPin.style.top = '50%';
    updatePinColor(0.5, 0.5);
    initPinDrag();
    showCandidates(dominant.hex);
    swatchPreview.style.backgroundColor = dominant.hex;
  }

  function updatePinColor(nx, ny) {
    var color = ColorEngine.extractColorAtPoint(photoImage, nx, ny);
    currentPhotoHex = color.hex;
    swatchPreview.style.backgroundColor = color.hex;
    showCandidates(color.hex);
  }

  function initPinDrag() {
    var wrap = $('#photo-image-wrap');
    photoPin.addEventListener('touchstart', function (e) { e.preventDefault(); pinDragging = true; }, { passive: false });
    photoPin.addEventListener('mousedown', function () { pinDragging = true; });
    document.addEventListener('touchmove', function (e) {
      if (!pinDragging) return; e.preventDefault();
      var touch = e.touches[0];
      var rect = photoImage.getBoundingClientRect();
      var nx = Math.max(0, Math.min(1, (touch.clientX - rect.left) / rect.width));
      var ny = Math.max(0, Math.min(1, (touch.clientY - rect.top) / rect.height));
      photoPin.style.left = (nx * 100) + '%'; photoPin.style.top = (ny * 100) + '%';
      updatePinColor(nx, ny);
    }, { passive: false });
    document.addEventListener('mousemove', function (e) {
      if (!pinDragging) return;
      var rect = photoImage.getBoundingClientRect();
      var nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      var ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      photoPin.style.left = (nx * 100) + '%'; photoPin.style.top = (ny * 100) + '%';
      updatePinColor(nx, ny);
    });
    document.addEventListener('touchend', function () { pinDragging = false; });
    document.addEventListener('mouseup', function () { pinDragging = false; });
    photoImage.addEventListener('click', function (e) {
      var rect = photoImage.getBoundingClientRect();
      var nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      var ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      photoPin.style.left = (nx * 100) + '%'; photoPin.style.top = (ny * 100) + '%';
      updatePinColor(nx, ny);
    });
  }

  function showCandidates(hex) {
    var results = ColorEngine.findClosestColors(hex, 3);
    var html = '';
    results.forEach(function (r) {
      var c = r.color;
      var dist = Math.round(r.distance * 100) / 100;
      html += '<button type="button" class="candidate-card" data-name="' + escAttr(c.nameZh || c.nameEn) + '">';
      html += '<span class="candidate-swatch" style="background-color:' + c.hex + '"></span>';
      html += '<span class="candidate-info">';
      html += '<span class="candidate-name-en">' + escHtml(c.nameEn || c.nameZh) + '</span>';
      if (c.nameZh && c.nameEn) html += '<span class="candidate-name-zh">' + escHtml(c.nameZh) + '</span>';
      html += '<span class="candidate-dist">' + c.hex + ' &middot; &Delta;E ' + dist + '</span>';
      html += '</span></button>';
    });
    candidateList.innerHTML = html;
    candidates.classList.remove('hidden');
    candidateList.querySelectorAll('.candidate-card').forEach(function (card) {
      card.addEventListener('click', function () {
        var color = getColorByName(card.dataset.name);
        confirmColor(color);
      });
    });
  }

  function confirmColor(colorObj) {
    addColor(colorObj);
    showHarmonyView(colorObj);
  }

  // =========================================================================
  // Browse
  // =========================================================================
  function initBrowse() {
    var tabHtml = '';
    FAMILIES.forEach(function (fam, i) {
      tabHtml += '<button type="button" class="family-tab' + (i === 0 ? ' active' : '') + '" data-family="' + fam + '">' + fam + '</button>';
    });
    familyTabs.innerHTML = tabHtml;
    familyTabs.querySelectorAll('.family-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        familyTabs.querySelectorAll('.family-tab').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        renderColorGrid(tab.dataset.family);
      });
    });
    renderColorGrid(FAMILIES[0]);
  }

  function renderColorGrid(family) {
    var colors = getColorsByFamily(family);
    var html = '';
    colors.forEach(function (c) {
      html += '<button type="button" class="color-card" data-name="' + escAttr(c.nameZh || c.nameEn) + '">';
      html += '<span class="color-card-swatch" style="background-color:' + c.hex + '"></span>';
      html += '<span class="color-card-name-en">' + escHtml(c.nameEn || c.nameZh) + '</span>';
      if (c.nameZh) html += '<span class="color-card-name-zh">' + escHtml(c.nameZh) + '</span>';
      html += '</button>';
    });
    colorGrid.innerHTML = html;
    colorGrid.querySelectorAll('.color-card').forEach(function (card) {
      card.addEventListener('click', function () {
        var color = getColorByName(card.dataset.name);
        showHarmonyView(color);
      });
    });
  }

  // =========================================================================
  // My Colors
  // =========================================================================
  function loadMyColors() {
    try { return JSON.parse(localStorage.getItem(LS_COLORS)) || []; } catch (e) { return []; }
  }
  function saveMyColors(colors) { localStorage.setItem(LS_COLORS, JSON.stringify(colors)); }
  function addColor(colorObj) {
    var mine = loadMyColors();
    var name = colorObj.nameZh || colorObj.nameEn;
    if (!mine.some(function (m) { return m.datasetName === name; })) {
      mine.push({ datasetName: name, hex: colorObj.hex, addedAt: new Date().toISOString().slice(0, 10) });
      saveMyColors(mine);
    }
  }
  function removeColor(name) {
    saveMyColors(loadMyColors().filter(function (m) { return m.datasetName !== name; }));
    renderMyColors();
  }
  function renderMyColors() {
    var mine = loadMyColors();
    if (mine.length === 0) { mineGrid.innerHTML = ''; mineEmpty.classList.remove('hidden'); return; }
    mineEmpty.classList.add('hidden');
    var html = '';
    mine.forEach(function (m) {
      var c = getColorByName(m.datasetName);
      html += '<button type="button" class="mine-card" data-name="' + escAttr(m.datasetName) + '">';
      html += '<span class="mine-swatch" style="background-color:' + m.hex + '"></span>';
      html += '<span class="mine-name">' + escHtml(m.datasetName) + '</span>';
      html += '<span class="mine-date">' + m.addedAt + '</span>';
      html += '<span class="mine-remove" data-name="' + escAttr(m.datasetName) + '">&times;</span>';
      html += '</button>';
    });
    mineGrid.innerHTML = html;
    mineGrid.querySelectorAll('.mine-card').forEach(function (card) {
      card.addEventListener('click', function (e) {
        if (e.target.classList.contains('mine-remove')) return;
        var color = getColorByName(card.dataset.name);
        if (color) showHarmonyView(color);
      });
    });
    mineGrid.querySelectorAll('.mine-remove').forEach(function (btn) {
      btn.addEventListener('click', function (e) { e.stopPropagation(); removeColor(btn.dataset.name); });
    });
  }

  // =========================================================================
  // Harmony View
  // =========================================================================
  function showHarmonyView(colorObj) {
    currentHarmonyColor = colorObj;
    currentEmotionFilter = 'all';

    // Hero: full-bleed color wash
    var isDark = (colorObj.luminance || 128) < 100;
    var textClass = isDark ? 'light' : 'dark';
    var heroHtml = '<div class="harmony-wash" style="background-color:' + colorObj.hex + '">';
    heroHtml += '<h2 class="harmony-name-en ' + textClass + '">' + escHtml(colorObj.nameEn || colorObj.nameZh) + '</h2>';
    if (colorObj.nameZh && colorObj.nameEn) heroHtml += '<p class="harmony-name-zh ' + textClass + '">' + escHtml(colorObj.nameZh) + '</p>';
    heroHtml += '<p class="harmony-hex ' + textClass + '">' + colorObj.hex + '</p>';
    heroHtml += '</div>';
    harmonyHero.innerHTML = heroHtml;

    // Generate palettes
    var palettes = HarmonyEngine.generatePalettes(colorObj);

    // Emotion filter buttons
    var seenEmotions = {};
    var filterHtml = '<button type="button" class="emotion-btn active" data-emotion="all">All</button>';
    for (var size in palettes) {
      for (var i = 0; i < palettes[size].length; i++) {
        var em = palettes[size][i].emotion;
        if (!seenEmotions[em]) {
          seenEmotions[em] = true;
          filterHtml += '<button type="button" class="emotion-btn" data-emotion="' + em + '">' + em + '</button>';
        }
      }
    }
    emotionFilters.innerHTML = filterHtml;

    emotionFilters.querySelectorAll('.emotion-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        emotionFilters.querySelectorAll('.emotion-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        currentEmotionFilter = btn.dataset.emotion;
        renderPalettes(palettes);
      });
    });

    renderPalettes(palettes);
    switchView('harmony');
  }

  function renderPalettes(palettes) {
    var mine = loadMyColors();
    var ownedHexes = mine.map(function (m) { return m.hex; });
    var sizes = ['2color', '3color', '4color', '5color'];
    var sizeLabels = { '2color': '2-Color Palettes', '3color': '3-Color Palettes', '4color': '4-Color Palettes', '5color': '5+ Color Palettes' };
    var html = '';

    sizes.forEach(function (size) {
      var filtered = palettes[size].filter(function (p) {
        return currentEmotionFilter === 'all' || p.emotion === currentEmotionFilter;
      });
      if (filtered.length === 0) return;

      html += '<div class="palette-group">';
      html += '<h3 class="palette-group-title">' + sizeLabels[size] + '</h3>';
      filtered.forEach(function (p) {
        html += '<div class="palette-row">';
        html += '<div class="palette-swatches">';
        p.colors.forEach(function (c) {
          var isOwned = ownedHexes.indexOf(c.hex) !== -1;
          html += '<button type="button" class="palette-dot" data-name="' + escAttr(c.nameZh || c.nameEn) + '"';
          html += ' style="background-color:' + c.hex + '"';
          html += ' title="' + escAttr(c.nameEn || c.nameZh) + '">';
          if (isOwned) html += '<span class="owned-mark">&check;</span>';
          html += '</button>';
        });
        html += '</div>';
        html += '<div class="palette-meta">';
        html += '<span class="palette-method">' + p.method + '</span>';
        html += '<span class="palette-emotion ' + p.emotion + '">' + p.emotion + '</span>';
        html += '</div>';
        // Color names below swatches
        html += '<div class="palette-names">';
        p.colors.forEach(function (c) {
          html += '<span class="palette-color-name">' + escHtml(c.nameEn || c.nameZh) + '</span>';
        });
        html += '</div>';
        html += '</div>';
      });
      html += '</div>';
    });

    harmonyGroups.innerHTML = html;

    // Tap swatches to navigate
    harmonyGroups.querySelectorAll('.palette-dot').forEach(function (dot) {
      dot.addEventListener('click', function () {
        var color = getColorByName(dot.dataset.name);
        if (color) showHarmonyView(color);
      });
    });
  }

  // =========================================================================
  // Utils
  // =========================================================================
  function escHtml(str) { var d = document.createElement('div'); d.textContent = str; return d.innerHTML; }
  function escAttr(str) { return (str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

})();
