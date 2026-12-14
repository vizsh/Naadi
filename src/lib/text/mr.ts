// All the Marathi interface text, in one chunk that loads when Marathi is chosen.
import type { UiText } from '../ui-text';
import { mr0 } from './core.mr';
import { mr as owner_ } from './owner.mr';
import { mr as work_ } from './work.mr';
import { mr as case_ } from './case.mr';
import { mr as case2_ } from './case2.mr';
import { mr as story_ } from './story.mr';
import { mr as lab_ } from './lab.mr';
import { mr as analyse_ } from './analyse.mr';
import { mr as model_ } from './model.mr';
import { mr as fail_ } from './fail.mr';
import { mr as feat_ } from './feat.mr';
import { mr as scen_ } from './scen.mr';

export const MR: UiText = { ...mr0, ...owner_, ...work_, ...case_, ...case2_, ...story_, ...lab_, ...analyse_, ...model_, ...fail_, ...feat_, ...scen_ };
