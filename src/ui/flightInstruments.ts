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

export const flightDiagram = `
<svg class="flight-diagram" viewBox="0 0 170 58" stroke="currentColor" fill="none" aria-hidden="true">
  <g class="scope-grid" stroke="#39978c">
    <path d="M3 7h44M3 50h44M123 7h44M123 50h44M85 0v58M40 29h90" stroke-dasharray="3 3"/>
    <path d="M4 13v32m162 0V13M7 17h11m-11 6h7m-7 6h11m-11 6h7m-7 6h11m145 0h-11m11-6h-7m7-6h-11m11-6h-7m7-6h-11"/>
  </g>
  <g class="scope-fighter" stroke-width="1.5" stroke-linejoin="round">
    <path d="M85 2l5 9 3 13 9 5 2-12 3 1 2 14 19 10v4l-25-3-3 7-8-4-2 5H80l-2-5-8 4-3-7-25 3v-4l19-10 2-14 3-1 2 12 9-5 3-13z"/>
    <path d="M77 24l1 22m15-22-1 22M68 29l2 21m32-21-2 21M80 19h10l-5-9Z"/>
    <path d="M81 55h8m-24-2h7m26 0h7" stroke="#ffba54"/>
    <path class="scope-grid" d="M29 13l6 5-6 5m112-10-6 5 6 5" stroke="#73eaff"/>
  </g>
  <path class="instrument-scan" d="M27 0h116" stroke="#ccffea" stroke-width="1.6"/>
  <g class="ship-systems" font-family="Consolas, monospace" font-size="11" font-weight="bold" stroke="none">
    <path d="M72 5v48" stroke="#499b94"/>
    ${[['ENG',86,'#79eaff'],['SHD',100,'#76ffbb'],['PWR',94,'#ffc468']].map(([label,value,color],i)=>`
      <g transform="translate(79 ${12+i*18})">
        <g class="system-row" style="--lag:${i*.62}s">
          <text fill="#d6fffa">${label}</text>
          <text x="88" text-anchor="end" fill="${color}">${value}%</text>
          <path d="M0 4h88" stroke="#295457" stroke-width="3" stroke-dasharray="4 2"/>
          <path class="system-fill" d="M0 4h${Number(value)*.88}" stroke="${color}" stroke-width="3" stroke-dasharray="4 2"/>
        </g>
      </g>`).join('')}
  </g>
</svg>`;

// Extra ticks beyond the clipping window keep both tapes populated during climbs.
function flightTape(right: boolean) {
  const x = right ? 656 : 64, direction = right ? -1 : 1;
  return `<g class="flight-tape ${right ? 'altitude' : 'airspeed'}">
    ${Array.from({length: 31}, (_, i) => {
      const step = i - 15, y = 94 - step * 10;
      const major = step % 5 === 0;
      const label = step === 0 ? '00' : (step > 0 ? '+' : '−') + Math.abs(step * 2);
      return `<path d="M${x} ${y}h${direction*(major ? 19 : 9)}"/>${major ?
        `<text x="${x-direction*22}" y="${y+4}" fill="currentColor" stroke="none">${label}</text>` : ''}`;
    }).join('')}
  </g>`;
}

export const flightScale = `
<svg class="flight-scale" viewBox="0 0 720 188" fill="none" stroke="currentColor" aria-hidden="true"
     font-family="monospace" font-size="12" text-anchor="middle" stroke-width="1.3">
  <defs><clipPath id="tape-window"><rect y="18" width="720" height="152"/></clipPath></defs>
  <g clip-path="url(#tape-window)">
    ${flightTape(false)}
    ${flightTape(true)}
  </g>
  <path d="M64 18v152M656 18v152" opacity=".65"/>
  <path class="tape-pointers" d="M89 89l-6 5 6 5zM631 89l6 5-6 5z" fill="currentColor"/>
  <path d="M318 20h84M360 15v10m-30-8v6m60-6v6M350 166h20"/>
  <g class="pitch-ladder">
    <path d="M230 52v6h69m122 0h69v-6M194 94h60m212 0h60"/>
    <path d="M230 136v-6h69m122 0h69v6" stroke-dasharray="9 4"/>
    <g fill="currentColor" stroke="none">
      <text x="213" y="62">05</text><text x="507" y="62">05</text>
      <text x="213" y="134">−05</text><text x="507" y="134">−05</text>
    </g>
  </g>
</svg>`;
