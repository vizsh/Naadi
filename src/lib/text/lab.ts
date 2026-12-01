// The Live Lab: a phone or laptop on a running machine.
const en = {
  lab: {
    title: 'Live Lab: your phone is the sensor',
    sub: 'Hold your phone or laptop against a running fan, motor or pump, or use the synthesised fan. NAADI learns that machine’s normal in 20 seconds, then punches a card every two seconds. Audio is analysed in this tab and never leaves the device.',
    mic: 'Use the microphone', synth: 'Use a synthesised fan', motion: 'Add the motion sensor',
    learning: (s: number) => `Learning normal · ${s} s of 20`, again: 'Learn normal again', learn: 'Learn normal · 20 s',
    removeFault: 'Remove the fault', addFault: 'Add a bearing fault', stop: 'Stop',
    onFloor: 'On the shed floor as a tenth machine', seeFloor: 'See it on the floor', takeOff: 'Take it off', putFloor: 'Put it on the shed floor',
    noMic: (err: string) => `Could not open the microphone: ${err}. Try the synthesised fan.`,
    denied: 'The microphone is blocked for this site. Allow it in the browser’s site settings, or try the synthesised fan.',
    choose: 'Choose a sensor to begin.',
    listening: 'Listening. Press Learn normal while the machine runs as it usually does.',
    learningNow: 'Learning this machine’s normal… keep it running as usual.',
    watching: (hint: boolean, floor: boolean) => `Watching. A card is punched every two seconds${hint ? '; now press Add a bearing fault' : ''}.${floor ? ' Its chain is also hanging on the shed floor; the sensor keeps listening until you stop it.' : ''}`,
    specH: 'Spectrum, live', specSub: 'Log frequency, 60 Hz to 8 kHz. Ink is now; grey is the normal you taught it.',
    now: 'Now', yourNormal: 'Your normal', specAria: 'Live spectrum',
    s1: 'Choose a sensor.', s1p: 'Your microphone held against a running fan, motor or pump, or the synthesised fan if the room is silent.',
    s2: 'Learn normal for 20 seconds.', s2p: '400 frames of 21 features; NAADI fits a mean, a shrunk covariance and a threshold from your own machine.',
    s3: 'Watch the cards.', s3p: 'One every two seconds. Touch the fan guard, or add a bearing fault, and holes punch as the distance crosses its threshold.',
    unusual: 'How unusual', unusualSub: 'Mahalanobis distance of every frame from your normal, against a threshold set by that normal.',
    threshold: 'threshold', state: { act: 'Act', watch: 'Watch', normal: 'Normal' },
    mathPre: 'Each frame becomes 21 numbers, standardised against your normal:',
    mathPost: ', with Σ̂ shrunk toward the identity by Ledoit–Wolf. The threshold is 1.25 × the 99.5th percentile of your own normal frames, so it is set by your machine, not by us.',
    fitted: (a: string) => `Fitted on 400 frames: 21 features, Ledoit–Wolf shrinkage α = ${a}. Threshold = 1.25 × the 99.5th percentile of your own normal.`,
    motionLine: (rms: string, hz: string) => `Motion sensor: ${rms} m/s² RMS, strongest at ${hz} Hz.`,
    fall: 'Waterfall', fallSub: 'Time runs right to left; darker means louder at that frequency.', fallAria: 'Spectrogram waterfall',
    fallIdle: 'The waterfall scrolls here once a sensor is on: each column is one frame, darker where that frequency is louder. A bearing knock shows as a dark band near 3 kHz.',
    cards: 'Cards, punched live', cardsSub: 'One card every two seconds. A hole when a channel stays more than 3.5 standard deviations from your normal for 30% of the card.',
    changed: 'What changed', changedIdle: 'Once it knows your normal, the bands that moved most show here. Until then, what the eight hole positions on each card mean:',
    gloss: [['Level', 'overall loudness'], ['Impulse', 'crest and kurtosis: knocks and impacts'], ['Low', '60–200 Hz: unbalance, looseness'], ['Low-mid', '200–600 Hz: blade pass, belts'], ['Mid', '0.6–2 kHz: gears, hum harmonics'], ['High', '2–8 kHz: bearings, cavitation, rubbing'], ['Tonality', 'flatness: a tone rising out of noise'], ['Brightness', 'spectral centroid moving up or down']] as [string, string][],
    noChange: 'Nothing has moved more than 3 dB from normal.',
  },
};
export type LabText = typeof en;

// Hindi and Marathi are in ./lab.hi.ts and ./lab.mr.ts, loaded only when chosen
export const LAB = { en };
