import type { TowerType } from '../sim/types';

type Cue = TowerType | 'nuclear' | 'blast' | 'hit' | 'build' | 'upgrade' | 'sell' | 'select' | 'deny'
  | 'warning' | 'start' | 'clear' | 'escaped' | 'won' | 'lost' | 'ready';

// Mono sound design. Layers share a short attack and ease to zero to avoid clicks.
type Layer = [start: number, length: number, fromHz: number, toHz: number, level: number,
  timbre?: 'tone' | 'metal' | 'hiss' | 'rumble' | 'buzz'];
const notes = (frequencies: number[], step: number, length: number): Layer[] =>
  frequencies.map((hz, i) => [i*step,length,hz,hz,.29,'tone']);

const recipes: Record<Cue, Layer[] | typeof electricCrackle> = {
  gatling: [[0,.072,290,81,.38],[0,.052,0,0,.36,'hiss'],[.015,.052,1750,840,.085,'metal']],
  tank: [[0,.38,154,41,.61],[0,.19,0,0,.52,'rumble'],[0,.065,0,0,.28,'hiss']],
  missile: [[0,.32,240,890,.14,'buzz'],[0,.36,0,0,.39,'hiss'],[0,.24,0,0,.38,'rumble']],
  pulse: [[0,.36,0,0,.17,'hiss'],[0,.36,1318,1250,.18,'tone'],[.07,.42,1975,1860,.13,'tone'],[.12,.32,2637,2500,.08,'tone']],
  lance: [[0,.12,1420,210,.25,'buzz'],[0,.23,240,62,.38,'metal']],
  railgun: electricCrackle,
  flame: [[0,.26,0,0,.46,'rumble'],[0,.22,0,0,.21,'hiss'],[0,.21,92,57,.13,'buzz']],
  laser: [[0,.175,1180,855,.142,'buzz'],[.018,.17,1760,1280,.074]],
  nuclear: [[0,.13,0,0,.38,'hiss'],[0,.82,182,36,.61],[.04,1.95,0,0,.73,'rumble'],[.28,1.18,82,31,.32]],
  blast: [[0,.42,0,0,.57,'rumble'],[0,.37,126,46,.40],[0,.081,0,0,.22,'hiss']],
  hit: [[0,.105,382,107,.17,'buzz'],[0,.065,0,0,.13,'hiss']],
  build: [[0,.16,240,84,.31,'metal'],[0,.11,0,0,.21,'rumble'],[.074,.18,580,780,.20]],
  upgrade: notes([392,494,587,784],.062,.25),
  sell: notes([784,587,392],.052,.16),
  select: [[0,.072,610,835,.18]],
  deny: [[0,.14,174,127,.24,'buzz']],
  warning: [[0,.12,880,880,.22]],
  start: [[0,.42,98,98,.19,'metal'],...notes([294,440,587],.094,.32)],
  clear: notes([523,659,784],.082,.29),
  escaped: [[0,.24,415,235,.32,'buzz'],[.225,.26,415,235,.31,'buzz']],
  won: notes([392,494,587,784,988,1175,1568],.125,.52),
  lost: notes([330,294,247,196,165,110],.185,.58),
  ready: notes([523,784],.075,.21),
};

export type SoundCue = Cue;
export const cues = Object.keys(recipes) as Cue[];

// Two uneven bursts of band-limited noise. Each tiny arc strikes quickly,
// then dies away before the next one, without a pitched oscillator.
function electricCrackle(rate: number, variant: number) {
  const samples = new Float32Array(Math.ceil(rate * .21));
  let seed = 34981 + variant * 7919;
  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const fast = 1 - Math.exp(-2*Math.PI*5200/rate);
  const slow = 1 - Math.exp(-2*Math.PI*480/rate);
  const decay = Math.exp(-1/(rate*.0018));
  for (const start of [0, .095 + random()*.025]) {
    const duration = .052 + random()*.026;
    let high = 0, low = 0, spark = 0, next = 0;
    const offset = Math.floor(start * rate);
    for (let i = 0; i < duration*rate; i++) {
      const t = i/rate;
      if (t >= next) {
        spark = i === 0 ? 1 : .4 + random()*.6;
        next = t + .002 + random()*.009;
      }
      const noise = random()*2-1;
      high += fast*(noise-high);
      low += slow*(noise-low);
      const envelope = Math.min(1,t/.00035) * (1-t/duration)**.65;
      samples[offset+i] = Math.tanh((high-low)*(.19 + spark*.93)*envelope);
      spark *= decay;
    }
  }
  return samples;
}

export function synthesize(cue: Cue, rate: number, variant = 0) {
  const layers = recipes[cue];
  if (typeof layers === 'function') return layers(rate, variant);
  const samples = new Float32Array(Math.ceil(rate*Math.max(...layers.map(([t,len])=>t+len))));
  let seed = 34981;
  for (const [start,length,from,to,volume,timbre] of layers) {
    const offset = Math.floor(start*rate), size = Math.floor(length*rate);
    let phase=0, low=0;
    for(let i=0;i<size;i++) {
      const p=i/size;
      const envelope=Math.min(1,i/(rate*.003))*(1-p)**2;
      phase+=2*Math.PI*(to+(from-to)*(1-p)**3)/rate;
      let v=Math.sin(phase);
      if (timbre==='metal') v=.7*v+.3*Math.sin(phase*2.71);
      if (timbre==='buzz') v=Math.tanh(2*v)*(.77+.23*Math.cos(i*195/rate));
      if (timbre==='hiss'||timbre==='rumble') {
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const noise=seed/2147483648-1;
        low+=(noise-low)*.095;
        v=timbre==='rumble'?low*3:noise-low;
      }
      samples[offset+i]+=volume*v*envelope;
    }
  }
  for(let i=0;i<samples.length;i++) samples[i]=Math.tanh(samples[i]);
  return samples;
}
