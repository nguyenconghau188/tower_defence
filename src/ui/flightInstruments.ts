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
  <circle r="65" fill="url(#scope-face)"/>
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

export const flightDiagram = `
<svg class="flight-diagram" viewBox="0 0 170 58" stroke="currentColor" fill="none" aria-hidden="true">
  <g stroke="#39978c">
    <path d="M3 7h44M3 50h44M123 7h44M123 50h44M85 0v58M40 29h90" stroke-dasharray="3 3"/>
    <path d="M4 13v32m162 0V13M7 17h11m-11 6h7m-7 6h11m-11 6h7m-7 6h11m145 0h-11m11-6h-7m7-6h-11m11-6h-7m7-6h-11"/>
  </g>
  <g stroke-width="1.5" stroke-linejoin="round">
    <path d="M85 2l5 9 3 13 9 5 2-12 3 1 2 14 19 10v4l-25-3-3 7-8-4-2 5H80l-2-5-8 4-3-7-25 3v-4l19-10 2-14 3-1 2 12 9-5 3-13z"/>
    <path d="M77 24l1 22m15-22-1 22M68 29l2 21m32-21-2 21M80 19h10l-5-9Z"/>
    <path d="M81 55h8m-24-2h7m26 0h7" stroke="#ffba54"/>
    <path d="M29 13l6 5-6 5m112-10-6 5 6 5" stroke="#73eaff"/>
  </g>
</svg>`;
