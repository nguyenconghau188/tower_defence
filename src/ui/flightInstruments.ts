import gatlingDisplay from './gatling-display.png';

// The beam starts at twelve o'clock and sweeps clockwise in SVG coordinates.
function radarEcho(x:number,y:number) {
  const phase=(Math.atan2(x,-y)/(2*Math.PI)+1)%1;
  return `<g class="scope-echo" transform="translate(${x} ${y})" style="--phase:${phase-1}">
    <circle class="echo-ring" r="5" stroke="#aaffbe" stroke-width="1.5"/>
    <circle class="echo-dot" r="3" fill="#deffb5" stroke="#75ff89"/>
  </g>`;
}

export const flightRadar = `
<svg class="flight-radar" viewBox="-80 -80 160 160" fill="none" stroke="currentColor" aria-hidden="true">
  <defs>
    <radialGradient id="scope-face"><stop stop-color="#123627"/><stop offset="1" stop-color="#031514"/></radialGradient>
    <linearGradient id="scope-beam">
      <stop stop-color="#00eb65" stop-opacity="0"/>
      <stop offset=".55" stop-color="#00ef68" stop-opacity=".18"/>
      <stop offset="1" stop-color="#60ff88" stop-opacity=".65"/>
    </linearGradient>
  </defs>
  <circle r="65" fill="url(#scope-face)" fill-opacity=".46"/>
  <circle r="71" pathLength="360" stroke-dasharray=".9 4.1" stroke-width="4"/>
  <circle r="70" pathLength="360" stroke-dasharray="1 29" stroke-width="8"/>
  <g opacity=".6" stroke-width=".8">
    <circle r="43"/><circle r="22"/>
    <path d="M-65 0H65M0 -65V65M-46 -46L46 46M-46 46L46 -46" stroke-dasharray="3 3"/>
  </g>
  <g class="scope-sweep">
    <!-- Symmetric bounds keep the rotation pivot on the radar hub. -->
    <circle r="65" fill="none" stroke="none"/>
    <path d="M0 0L-63 -11A64 64 0 0 1 0 -64Z" fill="url(#scope-beam)" stroke="none"/>
    <path d="M0 0V-64" stroke="#48ff70" stroke-width="6" opacity=".28"/>
    <path d="M0 0V-64" stroke="#cbffb9" stroke-width="2"/>
    <circle cy="-64" r="2.5" fill="#e1ffb4"/>
  </g>
  <path d="M-48 39L-20 23L0 0L22 -34L50 -38" stroke="#ff70ce" stroke-width="1.5"/>
  <g stroke="#8cffff" fill="#001416" stroke-width="1.5">
    <path d="M-20 18l5 5-5 5-5-5zM22 -39l5 5-5 5-5-5z"/>
    <circle cx="50" cy="-38" r="3"/>
    <path d="M-7 6L0 -10L7 6L0 3Z" fill="#71ffb0"/>
  </g>
  <path d="M34 11h7v7h-7zM-47 -17h6v6h-6z" stroke="#ffb64f"/>
  ${radarEcho(22,-34)}
  ${radarEcho(37.5,14.5)}
  ${radarEcho(9,51)}
  ${radarEcho(-20,23)}
  ${radarEcho(-44,-14)}
  <path d="M-76 -56v-19h19M76 56v19H57M-76 56v19h19M76 -56v-19H57" stroke="#51bfb2"/>
</svg>`;

export const gunMonitor = `<div class="gun-stats">
  <svg viewBox="0 0 106 76" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <path opacity=".55" d="M1 14V2h12M93 2h12v12M1 62v12h12m80 0h12V62"/>
    <image href="${gatlingDisplay}" x="10" y="-1" width="106" height="76"/>
    <path class="gun-scan" d="M1 3h104" stroke-width="2"/>
  </svg>
  <div class="telemetry"><strong>GATLING · L3</strong>
    <div><span>Năng lượng</span><b>98%</b></div>
    <div><span>Đạn</span><b class="range-ammo"></b></div>
    <div><span>Giáp</span><b>100%</b></div>
  </div>
</div>`;

export const sight = `<svg class="gun-sight" viewBox="-80 -38 160 76" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
  <path d="M-76 0h46l5 5h9m92-5H30l-5 5h-9M0-31v14M0 14v8m-7 5H7m-11 5h8"/>
  <circle r="21" stroke-dasharray="22 11" transform="rotate(15)"/>
  <path d="M-7 5 0-2l7 7" stroke-width="2.5"/>
</svg>`;
