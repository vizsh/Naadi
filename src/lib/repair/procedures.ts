// The repair procedures, as the mistri reads them: one per kind of fault, each step a pose on the
// bench (bench.ts), what to do, the tools, a time estimate and, where it matters, a safety note and
// the reason. Generic workshop practice only: no torque figures or part-specific settings that a
// motor's own manual should give. Sources for the reasons are listed in docs/19.
import type { FaultId } from '@/lib/model/setup';
import type { Damage } from './bench';

export interface Step {
  id: string;
  pose: string;
  title: string;
  do: string[];
  tools: string[];
  minutes: number;
  safety?: string;
  why?: string;
  /** the step where the mistri records what was found */
  inspect?: boolean;
}
export interface Procedure { title: string; damage: Damage; steps: Step[] }

const LOCKOUT: Step = {
  id: 'lockout', pose: 'lockout', title: 'Isolate, lock and tag', minutes: 5,
  do: ['Stop the machine and switch the isolator off.', 'Put your own lock on the isolator and hang a tag with your name and the time.', 'Press the start button: nothing must move. Check the terminals are dead with a tester.'],
  tools: ['Padlock', 'Tag', 'Voltage tester'],
  safety: 'Only the person whose lock it is takes it off. Never work on a motor that is only switched off at the starter.',
};
const GUARD: Step = {
  id: 'guard', pose: 'guard', title: 'Take off the belt guard', minutes: 4,
  do: ['Undo the guard’s fixings and lift it clear.', 'Lay it on the cloth: everything that comes off goes on the cloth, in order.'],
  tools: ['Spanner set'],
};
const RUN = (relearn: string): Step => ({
  id: 'run', pose: 'run', title: 'Guard on, lock off, run, teach NAADI', minutes: 10,
  do: ['Refit the belt guard before anything else.', 'Remove your lock and tag, switch the isolator on and run the machine empty for a few minutes: listen, and feel the housing warm evenly.', relearn],
  tools: ['Phone with NAADI'],
  safety: 'Count your tools back onto the cloth before you start the machine.',
});

function bearingJob(name: string, damage: Damage, lub: boolean): Procedure {
  return {
    title: `Replace the drive-end bearing ${name}`,
    damage,
    steps: [
      LOCKOUT,
      GUARD,
      { id: 'belt', pose: 'belt', title: 'Slacken and take off the V-belt', minutes: 5, do: ['Slacken the motor’s tensioning bolts and slide the motor towards the machine.', 'Roll the belt off the pulleys by hand. Never lever it off with a screwdriver.'], tools: ['Spanner set'] },
      { id: 'pulley', pose: 'pulley', title: 'Pull the motor pulley', minutes: 10, do: ['Loosen the pulley’s set screw.', 'Fit the puller’s jaws behind the pulley hub and draw it off straight. Keep the key safe.'], tools: ['Three-jaw puller', 'Allen key'], why: 'Hammering a pulley off sends the blows through the bearings you are about to keep.' },
      { id: 'kit', pose: 'kit', title: 'Unclip the NAADI kit', minutes: 2, do: ['Mark where the kit sits on the drive-end housing with a paint pen.', 'Unclip it and lay it on the cloth.'], tools: ['Paint pen'], why: 'It must go back on the same spot, or the new normal will not match the old one.' },
      { id: 'fan', pose: 'fan', title: 'Take off the fan cowl and the fan', minutes: 8, do: ['Undo the cowl screws and lift the cowl off.', 'Release the fan’s clip and ease it off the shaft. Clean the lint off the blades while it is off.'], tools: ['Screwdriver', 'Circlip pliers', 'Brush'] },
      { id: 'shield', pose: 'shield', title: 'Unbolt the drive-end shield', minutes: 10, do: ['Mark the shield and the frame so they go back the same way round.', 'Loosen the four bolts a little at a time, across, not round.', 'Tap the shield off its spigot evenly with a soft mallet.'], tools: ['Spanner set', 'Soft mallet', 'Paint pen'] },
      { id: 'rotor', pose: 'rotor', title: 'Draw the rotor out', minutes: 10, do: ['Support the shaft at both ends and draw the rotor straight out, keeping it off the stator.', 'Lay it on the cloth with both bearings clear of the floor.'], tools: ['A second pair of hands', 'Clean cloth'], safety: 'A rotor dragged across the stator damages the winding: lift, then draw.' },
      { id: 'pull', pose: 'pull', title: 'Pull the old bearing', minutes: 10, do: ['Fit the puller on the bearing’s inner ring, not the outer ring.', 'Draw it off steadily. Keep it: it is the evidence.'], tools: ['Three-jaw puller'], why: 'Pulling through the outer ring forces the load through the balls and dents the races.' },
      {
        id: 'inspect', pose: 'inspect', title: 'Look inside the old bearing', minutes: 8, inspect: true,
        do: ['Prise one seal off with a thin blade.', lub ? 'Look at the grease and the races: dry, dark or blued metal means it ran without a film.' : damage === 'outer' ? 'Turn the outer ring to its bottom, the load zone, and look for a pit or flaking on the race.' : 'Turn the inner ring slowly and look for a pit or flaking on its race.', 'Record below what you found, even if it is nothing.'],
        tools: ['Thin blade', 'Torch'],
        why: 'What the bearing shows is the only check NAADI ever gets of its diagnosis.',
      },
      { id: 'heat', pose: 'heat', title: 'Heat the new bearing', minutes: 6, do: [`Check the new bearing is a ${name}, the same number as the old one.`, 'Heat it on the induction heater to about 110 °C. Do not go past 120 °C; never use a flame.', lub ? 'A sealed bearing is greased for life: do not open it to add grease.' : 'Keep the seals on; it is greased for life.'], tools: ['Induction heater', 'Heat gloves', 'Surface thermometer'], safety: 'Hot steel: gloves on.', why: 'Heated, it slides on without force. SKF puts about 16% of premature bearing failures down to poor fitting.' },
      { id: 'fit', pose: 'fit', title: 'Slide it on, by the inner ring', minutes: 4, do: ['Wipe the shaft seat clean.', 'Slide the hot bearing on until it sits against the shoulder. Push only on the inner ring.', 'Hold it against the shoulder for a minute as it cools and grips.'], tools: ['Heat gloves', 'Clean cloth'], why: 'Pushing on the outer ring loads the balls and marks the races before the motor has run.' },
      { id: 'refit', pose: 'refit', title: 'Rotor in, shield on, fan and cowl on', minutes: 20, do: ['Feed the rotor back in, supporting both ends.', 'Fit the shield to your marks and tighten the four bolts across, a little at a time. The shaft must still turn freely by hand.', 'Refit the fan and its clip, then the cowl.'], tools: ['Spanner set', 'Soft mallet', 'Circlip pliers'] },
      { id: 'drive', pose: 'drive', title: 'Pulley, kit, belt; align and tension', minutes: 15, do: ['Refit the key and the pulley; tighten the set screw.', 'Clip the NAADI kit back on its mark.', 'Fit the belt. Lay a straightedge across both pulley faces: it should touch each face at two points.', 'Tension it: pressed at mid-span, a belt should move about 1.5 cm for each metre of span.'], tools: ['Straightedge', 'Spanner set', 'Tape measure'], why: 'A misaligned or slack belt is the next failure starting: SKF puts about a third of premature bearing failures down to fatigue, much of it from misalignment.' },
      RUN('On the phone: Learn normal again with the kit in place. The first cards should come back without holes.'),
    ],
  };
}

function driveJob(fault: FaultId): Procedure {
  if (fault === 'unb') return {
    title: 'Clean and check the pulley and fan for unbalance', damage: 'none',
    steps: [
      LOCKOUT, GUARD,
      { id: 'clean', pose: 'clean', title: 'Clean the fan and the pulley', minutes: 15, do: ['Take off the fan cowl.', 'Brush the lint and fluff off the fan blades and out of the pulley grooves: on a loom it packs on unevenly.', 'Look for a broken or bent blade.'], tools: ['Brush', 'Screwdriver'], why: 'A few grams of lint at the blade tips is enough to put the energy at 1× shaft speed.' },
      { id: 'balance', pose: 'balance', title: 'Check the pulley seat and key', minutes: 10, do: ['Refit the cowl.', 'Check the pulley’s set screw and key are tight and the pulley runs true: watch its rim against a fixed point while you turn the shaft by hand.', 'If it still wobbles, the pulley goes to a balancing shop.'], tools: ['Allen key', 'A fixed pointer'] },
      RUN('On the phone: Learn normal again. 1× should drop back to its old level.'),
    ],
  };
  if (fault === 'aln') return {
    title: 'Realign the motor and fit a new belt', damage: 'none',
    steps: [
      LOCKOUT, GUARD,
      { id: 'loosen', pose: 'loosen', title: 'Loosen the motor’s foot bolts', minutes: 5, do: ['Loosen all four foot bolts just enough to slide the motor.'], tools: ['Spanner set'] },
      { id: 'align', pose: 'align', title: 'Belt off; align with a straightedge', minutes: 20, do: ['Take the worn belt off.', 'Lay a straightedge across both pulley faces. Move and turn the motor until it touches each face at two points.', 'Shim under a foot if the motor sits low on one side.'], tools: ['Straightedge', 'Shims'], why: 'Shafts that meet at an angle flex twice a turn, which is the 2× NAADI saw.' },
      { id: 'tension', pose: 'tension', title: 'Fit the new belt and tension it', minutes: 10, do: ['Fit the new belt by hand.', 'Pressed at mid-span, it should move about 1.5 cm for each metre of span. Recheck after the first day’s running.'], tools: ['Tape measure'] },
      { id: 'torque', pose: 'torque', title: 'Tighten the foot bolts', minutes: 5, do: ['Tighten the four bolts across, a little at a time, checking the straightedge again as you go.'], tools: ['Spanner set', 'Straightedge'] },
      RUN('On the phone: Learn normal again. 2× should fall back below 1×.'),
    ],
  };
  return {
    title: 'Tighten and re-seat the motor mount', damage: 'none',
    steps: [
      LOCKOUT,
      { id: 'loosen', pose: 'loosen', title: 'Check every foot bolt', minutes: 10, do: ['Try each foot bolt with a spanner. Note any that turn.', 'Look for a gap under a foot: a soft foot rocks when one bolt is slackened.'], tools: ['Spanner set', 'Feeler gauge'], why: 'A loose mount rattles at the shaft speed and its harmonics: the ladder NAADI saw.' },
      { id: 'base', pose: 'base', title: 'Look at the base and the pad', minutes: 10, do: ['Look for cracks in the base and for a worn or missing mount pad.', 'Shim any soft foot so all four sit flat.'], tools: ['Torch', 'Shims'] },
      { id: 'torque', pose: 'torque', title: 'Tighten across', minutes: 5, do: ['Tighten the four bolts across, a little at a time.', 'Mark each bolt head and its washer with a paint line so loosening shows at a glance.'], tools: ['Spanner set', 'Paint pen'] },
      RUN('On the phone: Learn normal again. The harmonics should be gone.'),
    ],
  };
}

/** The procedure for the active fault, or null when there is nothing to repair. */
export function procedureFor(fault: FaultId, bearingName: string): Procedure | null {
  if (fault === 'none') return null;
  if (fault === 'or') return bearingJob(bearingName, 'outer', false);
  if (fault === 'ir') return bearingJob(bearingName, 'inner', false);
  if (fault === 'lub') return bearingJob(bearingName, 'dry', true);
  return driveJob(fault);
}

/** What the mistri can record at the inspection step, and the rule each finding confirms. */
export const FINDINGS = [
  { id: 'outer', label: 'Pit or flaking on the outer race', rule: 'BRG-OR-01' },
  { id: 'inner', label: 'Pit or flaking on the inner race', rule: 'BRG-IR-01' },
  { id: 'dry', label: 'Dry, dark or blued: no grease film', rule: 'BRG-LUB-02' },
  { id: 'nothing', label: 'Nothing visible', rule: null },
] as const;
export type FindingId = (typeof FINDINGS)[number]['id'];
export const SIZES = [
  { id: 'pin', label: 'Pinhead, under 1 mm' },
  { id: 'small', label: '1 to 3 mm' },
  { id: 'large', label: 'Over 3 mm' },
] as const;
export type SizeId = (typeof SIZES)[number]['id'];
