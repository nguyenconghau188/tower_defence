// Decorative range readouts in metres. The centre of each crossing is closest.
const contacts = [
  { type:'Bọ chớp', shell:`
    <path d="M4 9l41 6 14-9 11 9 28 3-14 8-15 2-26 5-19-12z"/>
    <path fill="#84eeff" d="M15 14l37 5-7 4 24-3-34 9 6-6z"/>` },
  { type:'Chiến thú', shell:`
    <path d="M41 21L16 17 3 3l12 6 13 1 4-9 9 10 8-9 7 8 10-6 6 11 16 1 11-6-6 13-8 4 11 7-15-1-10-6-21 7-22-8z"/>
    <path fill="#914039" d="M26 13l18-1 7 4-15 5zm22-2 14-2 11 9-14 2z"/>
    <path fill="#ffb354" d="M73 19h13l-9 4zM29 12l15-2-6 4z"/>` },
  { type:'Bọ giáp nặng', shell:`
    <path d="M10 25Q28-15 72 10L82 21l14-9-4 17-20 4H31z"/>
    <path stroke="#af7864" stroke-width="4" fill="none" d="M38 6L26 22M55 5l-8 20M68 11l-3 16"/>` },
];

function runner(shell:string) {
  return `<svg viewBox="0 0 100 50" fill="#331c29">
  <ellipse cx="47" cy="47" rx="36" ry="2.5" opacity=".4"/>
  <path fill="#ffd19b" opacity=".5" d="M0 39l20-4 29 11H0z"/>
  <g class="stride back"><path d="M42 23L16 33l12 14h-8L7 31l24-15zm23 1 24 4 3 18h-5l-5-13-19-2z"/></g>
  <g class="carapace">${shell}</g>
  <g class="stride"><path d="M43 21L27 36 12 43l-3 5 23-6 22-18zm18 1 16 10-13 14 9 1 13-17-16-10z"/></g>
</svg>`;
}

export const canyon = `<div class="canyon" aria-hidden="true">
  ${contacts.map(({type, shell}) => `<div class="runner">
    <div class="contact-tag">[<span>${type}</span> <b><i></i> m]</b></div>
    ${runner(shell)}
  </div>`).join('')}
</div>`;
