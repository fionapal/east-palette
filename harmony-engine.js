// East Palette — Harmony Engine
// Generates color palettes using 12 methods across 4 size groups.
// Emotion tagging via Ou-Woodcock-Wright temperature + WCAG contrast + saturation.
// Depends on: chroma.js, data.js (COLORS)

var HarmonyEngine = (function () {
  'use strict';

  var METHODS = {
    '2color': ['Complementary', 'Analogous Pair', 'Temperature Match'],
    '3color': ['Split-Complementary', 'Triadic', 'Main + 2 Variations'],
    '4color': ['Tetradic', 'Square', 'Main + 3 Supporting'],
    '5color': ['Analogous Range', 'Starmer 8-Color', 'Cross-Temperature']
  };

  // =========================================================================
  // Ou-Woodcock-Wright Temperature (from Google Material Color Utilities)
  // =========================================================================
  function colorTemp(hex) {
    var c = chroma(hex);
    var h = c.get('lch.h') || 0;
    var chr = c.get('lch.c') || 0;
    return -0.5 + 0.02 * Math.pow(chr, 1.07) * Math.cos((h - 50) * Math.PI / 180);
  }

  // =========================================================================
  // Find nearest color in dataset by hue proximity
  // =========================================================================
  function nearestByHue(targetHue, excludeHexes) {
    excludeHexes = excludeHexes || [];
    var best = null;
    var bestDist = Infinity;
    for (var i = 0; i < COLORS.length; i++) {
      var c = COLORS[i];
      if (excludeHexes.indexOf(c.hex) !== -1) continue;
      var h = chroma(c.hex).get('lch.h') || 0;
      var d = Math.abs(h - targetHue);
      if (d > 180) d = 360 - d;
      if (d < bestDist) { bestDist = d; best = c; }
    }
    return best;
  }

  // =========================================================================
  // Find nearest by Lab distance (perceptual)
  // =========================================================================
  function nearestByLab(targetHex, excludeHexes) {
    excludeHexes = excludeHexes || [];
    var t = chroma(targetHex).lab();
    var best = null, bestD = Infinity;
    for (var i = 0; i < COLORS.length; i++) {
      var c = COLORS[i];
      if (excludeHexes.indexOf(c.hex) !== -1) continue;
      var l = chroma(c.hex).lab();
      var d = Math.sqrt((t[0]-l[0])**2 + (t[1]-l[1])**2 + (t[2]-l[2])**2);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  function nearestByHueLuminance(targetHex, targetLum, excludeHexes) {
    excludeHexes = excludeHexes || [];
    var tH = chroma(targetHex).get('lch.h') || 0;
    var best = null, bestScore = Infinity;
    for (var i = 0; i < COLORS.length; i++) {
      var c = COLORS[i];
      if (excludeHexes.indexOf(c.hex) !== -1) continue;
      var h = chroma(c.hex).get('lch.h') || 0;
      var hd = Math.abs(h - tH);
      if (hd > 180) hd = 360 - hd;
      var ld = Math.abs((c.luminance || 128) - targetLum);
      var score = hd * 0.7 + ld * 0.3;
      if (score < bestScore) { bestScore = score; best = c; }
    }
    return best;
  }

  // =========================================================================
  // Generate all palettes for a given source color
  // =========================================================================
  function generatePalettes(colorObj) {
    var srcHex = colorObj.hex;
    var srcHue = chroma(srcHex).get('lch.h') || 0;
    var srcTemp = colorTemp(srcHex);
    var srcLum = colorObj.luminance || 128;
    var used = [srcHex];

    var results = { '2color': [], '3color': [], '4color': [], '5color': [] };

    // --- 2-Color ---
    // Complementary
    var comp = nearestByHue((srcHue + 180) % 360, used);
    if (comp) results['2color'].push({
      method: 'Complementary',
      colors: [colorObj, comp]
    });

    // Analogous Pair
    var analog = nearestByHue((srcHue + 30) % 360, used);
    if (analog && analog.hex !== (comp ? comp.hex : '')) {
      results['2color'].push({
        method: 'Analogous Pair',
        colors: [colorObj, analog]
      });
    } else {
      // Fallback: try other direction
      var analog2 = nearestByHue((srcHue - 30 + 360) % 360, used);
      if (analog2) results['2color'].push({
        method: 'Analogous Pair',
        colors: [colorObj, analog2]
      });
    }

    // Temperature Match
    var tempMatch = null;
    var bestTempDist = Infinity;
    for (var i = 0; i < COLORS.length; i++) {
      var c = COLORS[i];
      if (c.hex === srcHex) continue;
      var t = colorTemp(c.hex);
      if (Math.sign(t) === Math.sign(srcTemp) || (Math.abs(t) < 0.15 && Math.abs(srcTemp) < 0.15)) {
        var lumContrast = Math.abs((c.luminance || 128) - srcLum);
        if (lumContrast > 40 && lumContrast < bestTempDist) {
          bestTempDist = lumContrast;
          tempMatch = c;
        }
      }
    }
    if (tempMatch) results['2color'].push({
      method: 'Temperature Match',
      colors: [colorObj, tempMatch]
    });

    // --- 3-Color ---
    // Split-Complementary
    var sc1 = nearestByHue((srcHue + 150) % 360, [srcHex]);
    var sc2 = nearestByHue((srcHue + 210) % 360, [srcHex, sc1 ? sc1.hex : '']);
    if (sc1 && sc2) results['3color'].push({
      method: 'Split-Complementary',
      colors: [colorObj, sc1, sc2]
    });

    // Triadic
    var tr1 = nearestByHue((srcHue + 120) % 360, [srcHex]);
    var tr2 = nearestByHue((srcHue + 240) % 360, [srcHex, tr1 ? tr1.hex : '']);
    if (tr1 && tr2) results['3color'].push({
      method: 'Triadic',
      colors: [colorObj, tr1, tr2]
    });

    // Main + 2 Variations (tint + shade in dataset)
    var tintLum = Math.min(255, srcLum + 60);
    var shadeLum = Math.max(0, srcLum - 60);
    var v1 = nearestByHueLuminance(srcHex, tintLum, [srcHex]);
    var used3 = [srcHex, v1 ? v1.hex : ''];
    var v2 = nearestByHueLuminance(srcHex, shadeLum, used3);
    if (v1 && v2) results['3color'].push({
      method: 'Main + 2 Variations',
      colors: [colorObj, v1, v2]
    });

    // --- 4-Color ---
    // Tetradic (60-120-60-120)
    var tet1 = nearestByHue((srcHue + 60) % 360, [srcHex]);
    var tet2 = nearestByHue((srcHue + 180) % 360, [srcHex, tet1 ? tet1.hex : '']);
    var tet3 = nearestByHue((srcHue + 240) % 360, [srcHex, tet1 ? tet1.hex : '', tet2 ? tet2.hex : '']);
    if (tet1 && tet2 && tet3) results['4color'].push({
      method: 'Tetradic',
      colors: [colorObj, tet1, tet2, tet3]
    });

    // Square (90-90-90-90)
    var sq1 = nearestByHue((srcHue + 90) % 360, [srcHex]);
    var sq2 = nearestByHue((srcHue + 180) % 360, [srcHex, sq1 ? sq1.hex : '']);
    var sq3 = nearestByHue((srcHue + 270) % 360, [srcHex, sq1 ? sq1.hex : '', sq2 ? sq2.hex : '']);
    if (sq1 && sq2 && sq3) results['4color'].push({
      method: 'Square',
      colors: [colorObj, sq1, sq2, sq3]
    });

    // Main + 3 Supporting (Starmer-inspired: tint + shade + low-sat analogous)
    var sup1 = nearestByHueLuminance(srcHex, Math.min(255, srcLum + 50), [srcHex]);
    var used4 = [srcHex, sup1 ? sup1.hex : ''];
    var sup2 = nearestByHueLuminance(srcHex, Math.max(0, srcLum - 50), used4);
    var used4b = used4.concat([sup2 ? sup2.hex : '']);
    var sup3 = nearestByHue((srcHue + 40) % 360, used4b);
    if (sup1 && sup2 && sup3) results['4color'].push({
      method: 'Main + 3 Supporting',
      colors: [colorObj, sup1, sup2, sup3]
    });

    // --- 5+ Color ---
    // Analogous Range (H-60 to H+60, step 30)
    var analogRange = [colorObj];
    var aUsed = [srcHex];
    [-60, -30, 30, 60].forEach(function(offset) {
      var c = nearestByHue((srcHue + offset + 360) % 360, aUsed);
      if (c) { analogRange.push(c); aUsed.push(c.hex); }
    });
    if (analogRange.length >= 4) results['5color'].push({
      method: 'Analogous Range',
      colors: analogRange
    });

    // Starmer 8-Color (1 main + 4 variants + 3 supporting)
    var starmerColors = [colorObj];
    var sUsed = [srcHex];
    // 4 variants at different luminance levels
    [40, -30, 70, -50].forEach(function(offset) {
      var tl = Math.max(10, Math.min(250, srcLum + offset));
      var c = nearestByHueLuminance(srcHex, tl, sUsed);
      if (c) { starmerColors.push(c); sUsed.push(c.hex); }
    });
    // 3 supporting from adjacent hues
    [30, -40, 50].forEach(function(offset) {
      var c = nearestByHue((srcHue + offset + 360) % 360, sUsed);
      if (c) { starmerColors.push(c); sUsed.push(c.hex); }
    });
    if (starmerColors.length >= 6) results['5color'].push({
      method: 'Starmer 8-Color',
      colors: starmerColors
    });

    // Cross-Temperature Blend
    var warmColors = [colorObj];
    var wUsed = [srcHex];
    var cwarm = null;
    // Find opposite-temperature pool
    var oppositePool = [];
    for (i = 0; i < COLORS.length; i++) {
      var cc = COLORS[i];
      var ct = colorTemp(cc.hex);
      if (Math.sign(ct) !== Math.sign(srcTemp) && Math.abs(ct) > 0.3) {
        oppositePool.push(cc);
      }
    }
    // Pick 3 warm analogs + 2 from opposite pool (highest luminance contrast)
    [-30, 30].forEach(function(off) {
      var c = nearestByHue((srcHue + off + 360) % 360, wUsed);
      if (c) { warmColors.push(c); wUsed.push(c.hex); }
    });
    oppositePool.sort(function(a, b) {
      return Math.abs((b.luminance || 128) - srcLum) - Math.abs((a.luminance || 128) - srcLum);
    });
    for (var j = 0; j < Math.min(2, oppositePool.length); j++) {
      if (wUsed.indexOf(oppositePool[j].hex) === -1) {
        warmColors.push(oppositePool[j]);
        wUsed.push(oppositePool[j].hex);
      }
    }
    if (warmColors.length >= 5) results['5color'].push({
      method: 'Cross-Temperature',
      colors: warmColors
    });

    // Tag all palettes with emotion
    for (var size in results) {
      for (var k = 0; k < results[size].length; k++) {
        results[size][k].emotion = tagEmotion(results[size][k].colors);
      }
    }

    return results;
  }

  // =========================================================================
  // Emotion Tagging
  // =========================================================================
  function tagEmotion(colors) {
    // Mean temperature
    var sumTemp = 0;
    for (var i = 0; i < colors.length; i++) {
      sumTemp += colorTemp(colors[i].hex);
    }
    var meanTemp = sumTemp / colors.length;

    // Contrast = max luminance / min luminance
    var lums = colors.map(function(c) { return c.luminance || 128; });
    var maxLum = Math.max.apply(null, lums);
    var minLum = Math.min.apply(null, lums);
    var contrast = minLum > 0 ? maxLum / minLum : 99;

    // Mean saturation
    var sumSat = 0;
    for (i = 0; i < colors.length; i++) {
      sumSat += chroma(colors[i].hex).get('hsl.s') || 0;
    }
    var meanSat = sumSat / colors.length;

    // Rule-based mapping (first match wins)
    if (meanTemp <= 0 && contrast < 2.0 && meanSat < 0.3) return 'calm';
    if (meanTemp <= 0 && contrast >= 2.0 && contrast < 4.0 && meanSat >= 0.3 && meanSat < 0.6) return 'fresh';
    if (Math.abs(meanTemp) < 0.3 && contrast < 2.5 && meanSat < 0.4) return 'elegant';
    if (meanTemp > 0 && contrast >= 3.0 && meanSat >= 0.5) return 'bold';
    if (meanTemp > 0 && contrast < 3.0 && meanSat >= 0.2 && meanSat < 0.6) return 'intimate';
    if (contrast >= 5.0) return 'dramatic';
    return 'elegant';
  }

  return {
    generatePalettes: generatePalettes,
    tagEmotion: tagEmotion,
    colorTemp: colorTemp,
    METHODS: METHODS
  };
})();
