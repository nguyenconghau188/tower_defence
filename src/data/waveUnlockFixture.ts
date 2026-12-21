// Preserve coverage of custom unlock waves and the original CP16 scenarios.
import {level1Config} from './level1';
import {towersForStage} from './roster';

export const waveUnlockFixture={...level1Config,
  towers:towersForStage(15)};
