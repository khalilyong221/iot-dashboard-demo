// Single-stroke icons for the overview and the zone selector.
(() => {
  const glyphs={
    logo:'M3 10 12 5l9 5-9 5zM3 14l9 5 9-5M3 18l9 5 9-5M12 1v4',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
    server:'M4 3h16a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM4 14h16a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zM7 6.5h1M7 17.5h1',
    bell:'M5 10a7 7 0 1 1 14 0v3l2 4H3l2-4zM10 20q2 3 4 0',
    ticket:'M8 5H5v16h14V5h-3M8 3h8v4H8zM8 12l3 3 5-5',
    chart:'M3 3v18h18M8 17v-5m5 5V5m5 12V9',
    topology:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM6 16v-4h12v4M12 8v4',
    map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
    spark:'m10 4 2.5 7L19 13l-6.5 2.5L10 22l-2.5-6.5L1 13l6.5-2zM19 2v6m-3-3h6',
    play:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 8l6 4-6 4z',
    screen:'M2 4h20v13H2zM12 17v4M8 21h8M6 10h3l2-3 3 6 2-3h2',
    refresh:'M21 11a9 9 0 1 0-2 7M21 4v7h-7',
    pulse:'M2 12h5l3-9 4 18 3-9h5',
    disconnect:'m3 3 18 18M9 5a15 15 0 0 1 13 4m-4 4a10 10 0 0 0-4-2M2 9q1-1 3-2m0 6q2-2 4-2m-1 6q4-4 8 0m-4 3h.1',
    alert:'M10.5 4a1.7 1.7 0 0 1 3 0L22 19a1.5 1.5 0 0 1-1.5 2h-17A1.5 1.5 0 0 1 2 19zM12 10v4m0 3v.1',
    arrow:'M3 12h17m-7-7 7 7-7 7',next:'m9 6 6 6-6 6',close:'m6 6 12 12M6 18 18 6',
    bolt:'m14 2-11 12h8l-1 8 11-13h-8z',
    cold:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3m-6 16 3-3 3 3M3 11l4-1-1-4m12 12-1-4 4-1M6 18l1-4-4-1m18-2-4-1 1-4',
    warehouse:'M3 21V8l9-5 9 5v13H3zM7 21V11h10v10M7 14h10M7 17h10',
    leaf:'M20 3c-6 5-14 0-16 9a7 7 0 0 0 8 8c8-1 9-10 8-17zM3 22l12-12',
    water:'M12 2Q5 11 5 14a7 7 0 0 0 14 0q0-3-7-12zM9 14q0 3 3 3',
    building:'M5 21V3h14v18M3 21h18M9 7h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1',
    home:'m2 11 10-8 10 8M5 9v12h14V9M10 21v-7h4v7',
    target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v4m0 12v4M2 12h4m12 0h4m-8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0'
  };
  const icon=name=>'<svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[name]+'"/></svg>';
  document.querySelectorAll('[data-glyph]').forEach(node=>node.innerHTML=icon(node.dataset.glyph));
  window.overviewIcon=icon;
})();
