// Times are fractions of a shot. Show the action that is visible *now*.
// The overall lesson for the specific layer remains in the guide.
const operations = {
  coat: [
    [0, 'Center nozzle', 'The vacuum chuck holds W01 by its back. The dispense arm moves over the center.'],
    [
      0.12,
      'Dispense',
      'Liquid photoresist pools at the center. It will protect selected parts of the wafer.',
    ],
    [
      0.33,
      'Spin coat',
      'The nozzle retracts. Rotation spreads the resist toward the rim and throws excess into the catch bowl.',
    ],
    [
      0.71,
      'Thin the film',
      'As the solvent evaporates, the film thins. The chuck slows so the robot can lift W01.',
    ],
  ],
  expose: [
    [
      0,
      'Register',
      'The stage positions the coated wafer under the lens. The reticle above carries the pattern.',
    ],
    [
      0.15,
      'Scan through mask',
      'The reticle scans four times as fast as the wafer in the opposite direction. A slit of 248 nm ultraviolet light passes through the mask.',
    ],
    [
      0.42,
      'Project the image',
      'The lens projects the pattern at one quarter of its width onto the resist. Violet marks the exposed regions in the enlarged field.',
    ],
    [
      0.85,
      'Close shutter',
      'The resist now holds a chemical image. The next steps turn it into open windows.',
    ],
  ],
  develop: [
    [
      0,
      'Wet the surface',
      'The nozzle moves over the resist and dispenses developer while the wafer turns slowly.',
    ],
    [
      0.23,
      'Dissolve',
      'The wafer pauses under a puddle. Developer dissolves the exposed regions of the positive resist.',
    ],
    [0.6, 'Rinse', 'A water rinse carries away dissolved resist and stops development.'],
    [
      0.79,
      'Spin dry',
      'Water leaves the spinning edge. Open windows expose the material below the remaining resist.',
    ],
  ],
  etch: [
    [
      0,
      'Admit gas',
      'Gas enters through small holes in the distributor above the wafer. The pump draws it toward the exhaust.',
    ],
    [
      0.16,
      'Ignite plasma',
      'Radio-frequency power creates a plasma. The electric field near the wafer accelerates positive ions downward.',
    ],
    [
      0.3,
      'Etch windows',
      'Ion impacts help reactive species remove material in open windows. Resist shields the covered regions.',
    ],
    [
      0.8,
      'Pump out products',
      'Power switches off. The pump draws volatile reaction products away through the lower exhaust.',
    ],
  ],
  strip: [
    [0, 'Feed oxygen', 'Oxygen flows through the perforated plate above W01.'],
    [0.16, 'Create radicals', 'Energy from the plasma splits oxygen molecules into reactive atoms.'],
    [
      0.3,
      'Remove resist',
      'Oxygen reacts with the organic resist. The film thins as carbon oxides and water vapor form.',
    ],
    [
      0.8,
      'Evacuate',
      'The exhaust carries the gaseous products away. The patterned material remains on the wafer.',
    ],
  ],
  sputter: [
    [0, 'Admit argon', 'Argon enters the evacuated chamber. The aluminium target faces W01.'],
    [
      0.16,
      'Strike target',
      'The plasma supplies argon ions. They accelerate upward toward the negatively biased aluminium target.',
    ],
    [
      0.3,
      'Deposit metal',
      'Impacts eject aluminium atoms from the target. Gold streaks trace their paths down to the wafer.',
    ],
    [
      0.8,
      'Stop sputtering',
      'Power switches off. A continuous layer of aluminium covers the surface before patterning.',
    ],
  ],
  film: [
    [0, 'Prepare surface', 'The stage heats W01 while the inlet distributes vapor across the wafer.'],
    [
      0.21,
      'Surface reaction',
      'Gas molecules reach the heated surface. Chemical reactions leave a solid film behind.',
    ],
    [
      0.55,
      'Grow film',
      'More material forms on the exposed surfaces. The exhaust removes gaseous by-products.',
    ],
    [0.82, 'Purge', 'The supply closes. The pump removes the residual gases before unloading.'],
  ],
  fill: [
    [
      0,
      'Feed precursor',
      'Process gas enters above the lined openings. The wafer rests on a heated support.',
    ],
    [
      0.21,
      'Coat openings',
      'Vapor reaches the walls and bottom of each hole. Reactions there deposit a conductor.',
    ],
    [
      0.52,
      'Fill plugs',
      'Growth narrows the openings. The enlarged section shows the remaining space filling with conductor.',
    ],
    [0.72, 'Overburden', 'A continuous excess layer forms above the plugs. Polishing will separate them.'],
  ],
  polish: [
    [
      0,
      'Lower carrier',
      'A carrier holds W01 face down. A nozzle wets the rotating pad with polishing slurry.',
    ],
    [
      0.28,
      'Polish',
      'The head presses W01 against the pad. Slurry chemistry and abrasive particles remove the high spots.',
    ],
    [
      0.58,
      'Sweep pad',
      'The head moves across the rotating pad to spread the wear and level the film. The inset faces up.',
    ],
    [
      0.78,
      'Release pad',
      'The carrier lifts the wafer off the pad. The leveled surface is ready for cleaning and transfer.',
    ],
  ],
  beam: [
    [0, 'Extract ions', 'An electric field extracts charged dopant atoms from the ion source.'],
    [
      0.1,
      'Select ions',
      'The analyzer magnet bends the beam. Ions with the selected mass-to-charge ratio reach the accelerator.',
    ],
    [
      0.22,
      'Scan beam',
      'Electric fields accelerate and steer the ions across W01. Ions enter exposed silicon while the mask blocks them elsewhere.',
    ],
    [
      0.84,
      'Stop beam',
      'The dose is complete. Heating later repairs lattice damage and activates the implanted dopants.',
    ],
  ],
  heat: [
    [0, 'Ramp up', 'Lamp banks radiate heat toward the wafer. The glow represents temperature.'],
    [
      0.24,
      'Anneal',
      'Heat repairs damage to the crystal and moves implanted dopants into electrically active lattice sites.',
    ],
    [0.78, 'Cool down', 'Lamp power falls. The wafer cools before the robot transfers it.'],
  ],
  oxidation: [
    [
      0,
      'Heat silicon',
      'The heater raises the surface temperature while an oxidizing gas enters the chamber.',
    ],
    [
      0.24,
      'Grow oxide',
      'Oxidant reacts with silicon at the interface. The resulting oxide forms a thin insulating layer under the gate.',
    ],
    [0.78, 'Cool down', 'The oxidant supply stops. The wafer cools with its gate dielectric in place.'],
  ],
  align: [
    [0, 'Find marks', 'The XY stage moves the reference marks into the illuminated field of the objective.'],
    [
      0.38,
      'Measure offset',
      'Reflected light returns through the objective. The camera measures where the marks sit relative to the expected positions.',
    ],
    [0.78, 'Register position', 'The measured offsets locate the wafer relative to the tool coordinates.'],
  ],
  inspect: [
    [
      0,
      'Illuminate',
      'The objective focuses light onto the surface while the XY stage moves the wafer underneath.',
    ],
    [
      0.34,
      'Collect reflection',
      'Light reflects back into the objective. Changes in the image can reveal particles or pattern defects.',
    ],
    [
      0.78,
      'Read surface',
      'The microscope sees the surface. The enlarged section also illustrates the layers buried beneath it.',
    ],
  ],
}
const handling = {
  'Lift pins': 'Pins raise the wafer just enough for the two ceramic blades to slide beneath its back.',
  'Seat wafer': 'The blade slides clear and the lift pins lower W01 onto the chuck.',
  Withdraw: 'The robot pulls W01 straight out before moving sideways along the track.',
  'Insert wafer': 'The arm lines up with the receiving stage and extends into the tool.',
  'Track robot': 'The carriage runs inside the enclosed track. W01 travels on a fork between linked modules.',
  'Place on plate':
    'The pins take the wafer from the fork. The fork retracts before the wafer settles on the hotplate.',
  'Soft bake': 'Heat drives residual solvent out of the photoresist and stabilizes the film before exposure.',
  'Post-exposure bake':
    'In this example, heat drives a chemical reaction in exposed resist, changing how readily it dissolves.',
  'Cool on pins': 'The pins lift W01 away from the hot surface to cool before the next operation.',
  'Lift from plate': 'The fork slides under W01 and lifts it clear of the pins.',
  'Pump down':
    'Both gates are closed. The pump removes gas until the lock matches the pressure on the vacuum side.',
  'Vent load lock':
    'Both gates are closed. Filtered gas enters the lock until it matches the pressure on the room side.',
  'Open inner gate': 'The pressures match. The vacuum-side gate opens while the outer gate stays sealed.',
  'Seal inner gate': 'The vacuum robot retracts. The inner gate closes to isolate the process chamber.',
  'Open outer gate': 'The lock has returned to room pressure. The outer gate opens for the port robot.',
  'Seal outer gate': 'The port robot withdraws. The outer gate seals the lock before pumping begins.',
  'Seal FOUP':
    'With W01 resting on the slot rails, the empty fork withdraws and the load port closes the pod.',
  'Open FOUP': 'The load port unlocks the front door of the sealed wafer pod and lowers it out of the way.',
  'Lift FOUP':
    'The gripper holds the top flange. Four straps lift the closed wafer pod clear of the load port.',
  'Dock FOUP': 'The hoist lowers the sealed pod onto the next load port and aligns it with the door opener.',
  'Overhead transfer':
    'The overhead vehicle carries the sealed wafer pod (FOUP) along a ceiling rail. W01 stays in its assigned slot.',
  'Pick from slot': 'A ceramic fork enters the pod below W01, then rises to lift it off the slot rails.',
  'Return to slot': 'The fork slides into the assigned slot. Edge supports take the weight of W01.',
  'Robot load': 'The robot withdraws W01 from the pod, turns the fork and lines it up with the tool.',
  'Robot unload': 'The arm draws W01 out of the machine, turns in the open space and aligns with the pod.',
  'Pick up': 'The robot takes W01 from the process stage. It must clear the machine before turning.',
  'Set down': 'The robot brings W01 to the working position and releases it onto the receiving stage.',
}

export function cue(frame, scene) {
  const { shot, t } = frame
  if (shot.station) {
    const key = shot.tool === 'heat' && shot.station.i === 2 ? 'oxidation' : shot.tool
    const [, phase, text] = operations[key].findLast(([at]) => t >= at)
    return { phase, text }
  }
  const phase = scene.phase
  if (phase === 'Vacuum robot' || phase === 'Port robot') {
    const exiting = t < 0.5
    const text =
      phase === 'Vacuum robot'
        ? exiting
          ? 'The vacuum robot takes W01 from the chamber into the evacuated load lock.'
          : 'The vacuum robot collects W01 inside the evacuated lock and loads the process stage.'
        : exiting
          ? 'The room-side robot collects W01 from the vented lock and returns it to the pod.'
          : 'The room-side robot takes W01 from the pod and sets it on supports in the load lock.'
    return { phase, text }
  }
  return { phase, text: handling[phase] ?? shot.caption }
}
