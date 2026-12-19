// Align the effects with the cockpit artwork, independently of the viewport crop.
const interceptor = `
<svg viewBox="-205 -34 265 68" aria-hidden="true" fill="none">
  <g fill="url(#ion)">
    <path d="M-38-13L-204-8l166 1zM-38 7l-148 5 148 1z"/>
    <path d="M-34-3l-98 5 98 1z"/>
  </g>
  <g stroke="#111d2b" stroke-linejoin="round" fill="url(#alloy)">
    <path d="M23-2L-19-28l-14-2 10 18-16 6 1 13 14 4-12 20 15-3 44-25Z"/>
    <path d="M-27-25l21 16-12-3zM-30 26l24-17-13 4z" fill="#29384b"/>
    <path d="M-40-13l33-1 21 9-30 1-25-2zM-41 6l25-2 30 1-21 9-33-1z"/>
    <path d="M-33-4l25-5 36 3L56 0 24 5l-33 3-24-4Z"/>
    <path d="M2-4l10-2 16 3-9 3H4Z" fill="#072338"/>
    <path d="M6-4l7-1 8 1" stroke="#a4eaff"/>
    <path d="M-35-14l-7-9 16 5 12 10zM-35 13l-7 9 16-5 12-10z"/>
  </g>
  <path d="M-18-5l16 2M-37-11l14 1M-37 10l14-1" stroke="#ef8c47" stroke-width="2"/>
  <g fill="url(#thruster)">
    <ellipse cx="-41" cy="-10" rx="20" ry="10"/><ellipse cx="-41" cy="10" rx="20" ry="10"/>
    <ellipse cx="-34" rx="14" ry="7"/>
  </g>
  <circle cx="-32" cy="-29" r="1.7" fill="#ff5735"/><circle cx="-35" cy="30" r="1.6" fill="#80fff0"/>
</svg>`;

// The airframe is centered at 79% of the SVG including its exhaust.
// Keep the warning ring in the display plane while the ship banks.
const passingShip = `${interceptor}<i class="proximity-ring"></i>`;

export const orbitalScene=`<div class="orbital-scene" aria-hidden="true">
  <svg width="0" height="0" aria-hidden="true"><defs>
    <linearGradient id="alloy" x2=".22" y2="1">
      <stop stop-color="#e9f6ff"/><stop offset=".27" stop-color="#8296a9"/>
      <stop offset=".43" stop-color="#f7dcc8"/><stop offset=".51" stop-color="#51647a"/>
      <stop offset="1" stop-color="#131e2e"/>
    </linearGradient>
    <linearGradient id="ion">
      <stop stop-color="#0888ff" stop-opacity="0"/><stop offset=".73" stop-color="#009dff" stop-opacity=".34"/>
      <stop offset=".93" stop-color="#5be5ff"/><stop offset="1" stop-color="#fff"/>
    </linearGradient>
    <radialGradient id="thruster">
      <stop stop-color="white"/><stop offset=".16" stop-color="#87fdff"/>
      <stop offset="1" stop-color="#008cff" stop-opacity="0"/>
    </radialGradient>
    </defs></svg>
  <div class="viewport">
    <div class="patrol">${passingShip}</div>
    <div class="wingman">${passingShip}</div>
    <div class="horizon-strikes"><i></i><i></i><i></i><i></i></div>
  </div>
  <i></i><i></i>
</div>`;
