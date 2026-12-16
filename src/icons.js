(function (root) {
  const symbols={
    lotus:'<path d="M12 21Q3 21 1 12Q8 12 12 21Q16 12 23 12Q21 21 12 21Z"/><path d="M12 19Q5 11 12 3Q19 11 12 19M4 12L3 7Q7 8 9 11M20 12L21 7Q17 8 15 11"/>',
    right:'<path d="M4 12H20M13 5L20 12L13 19"/>',
    back:'<path d="M20 12H4M11 5L4 12L11 19"/>',
    full:'<path d="M3 9V4H9M15 4H21V9M21 15V20H15M9 20H3V15"/>',
    exit:'<path d="M8 3V9H2M22 9H16V3M16 21V15H22M2 15H8V21"/>',
    gear:'<path d="M9 4L10 2H14L15 4L18 5L20 5L22 9L20 11V14L21 16L19 19H16L14 21H10L8 19H5L3 16L4 14V11L2 9L4 5H6Z"/><circle cx="12" cy="11.8" r="3.4"/>',
    book:'<path d="M12 6C9 4 6 4 2 5V19Q8 17 12 20Q16 17 22 19V5Q17 3 12 6V20M5 9L9 10M15 10L19 9"/>',
    help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9Q9 6 12 6Q15 6 15 9C15 12 12 11 12 14M12 17V17.4"/>',
    sound:'<path d="M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18"/>',
    mute:'<path d="M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15"/>',
    pause:'<path stroke-width="4" d="M8 6V18M16 6V18"/>',
    play:'<path fill="currentColor" d="M6 4L20 12L6 20Z"/>',
    close:'<path d="M5 5L19 19M19 5L5 19"/>',
    heart:'<path stroke="#ffbf97" fill="#fa524e" d="M12 21C10 19 2 14 2 8Q2 2 8 3Q11 3 12 6Q15 1 20 4Q24 8 20 13Z"/><path d="M5 9Q5 6 8 6" stroke="#fff9ca"/>',
    coin:'<circle cx="12" cy="12" r="10" fill="#e79b30" stroke="#ffde70"/><circle cx="12" cy="12" r="7.3" fill="none" stroke="#ffca4d"/><path d="M9 9H15V15H9Z" stroke="#fff7a9" fill="#65320e"/>',
    star:'<path fill="currentColor" d="M12 2L15 8L22 9L17 14L18 21L12 18L6 21L7 14L2 9L9 8Z"/>',
    flag:'<path stroke="#fff4ca" fill="#e45d37" d="M5 4Q9 1 14 4Q16 6 21 3V14Q17 16 13 14Q8 12 5 15Z"/><path d="M5 3V21" stroke="#f8cc70" stroke-width="2.6"/>',
    check:'<path d="M3 13L9 19L21 5" stroke-width="3"/>',
    ice:'<path stroke="#ceffff" d="M12 1V23M3 6L21 18M3 18L21 6M9 4L12 7L15 4M9 20L12 17L15 20M4 10L8 9L7 5M17 19L16 15L20 14M4 14L8 15L7 19M17 5L16 9L20 10"/>',
    fire:'<path d="M6 14Q5 8 13 2Q12 7 17 10L18 7Q26 19 13 22Q16 18 11 14Q8 17 10 22Q1 20 4 10Z" fill="#ffc144" stroke="#fff6ad"/>',
    retry:'<path d="M4 10A8.5 8.5 0 1 1 5 17M4 4V10H10"/>',
    home:'<path d="M2 11L12 3L22 11M5 10V21H10V15H14V21H19V10"/>',
    plus:'<path stroke-width="3" d="M12 5V19M5 12H19"/>',
    aim:'<path d="M1 12H8M16 12H23M12 1V8M12 16V23"/><circle cx="12" cy="12" r="8"/>',
    upgrade:'<path d="M4 12L12 4L20 12M4 20L12 12L20 20"/>',
    moon:'<path d="M21 14A9.5 9.5 0 0 1 10 3Q8 16 21 14Z" fill="currentColor"/><path d="M17 3V9M14 6H20"/>'
  };
  root.icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(symbols[name]||'')+'</svg>';
  for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=root.icon(el.dataset.icon);
})(globalThis);
