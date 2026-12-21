import type {GameConfig} from '../sim/config';
import type {Stage} from '../sim/stages';
import {level1Config} from './level1';
import {level2Config} from './level2';
import {level3Config} from './level3';
import {level4Config} from './level4';
import {level5Config} from './level5';
import {level6Config} from './level6';
import {level7Config} from './level7';
import {level8Config} from './level8';
import {lunarLevels} from './lunar';

export const levels={
  1:level1Config,2:level2Config,3:level3Config,
  4:level4Config,5:level5Config,6:level6Config,7:level7Config,8:level8Config,...lunarLevels
} satisfies Record<Stage,GameConfig>;
