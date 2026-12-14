// All the Hindi interface text, in one chunk that loads when Hindi is chosen.
import type { UiText } from '../ui-text';
import { hi0 } from './core.hi';
import { hi as owner_ } from './owner.hi';
import { hi as work_ } from './work.hi';
import { hi as case_ } from './case.hi';
import { hi as case2_ } from './case2.hi';
import { hi as story_ } from './story.hi';
import { hi as lab_ } from './lab.hi';
import { hi as analyse_ } from './analyse.hi';
import { hi as model_ } from './model.hi';
import { hi as fail_ } from './fail.hi';
import { hi as feat_ } from './feat.hi';
import { hi as scen_ } from './scen.hi';

export const HI: UiText = { ...hi0, ...owner_, ...work_, ...case_, ...case2_, ...story_, ...lab_, ...analyse_, ...model_, ...fail_, ...feat_, ...scen_ };
