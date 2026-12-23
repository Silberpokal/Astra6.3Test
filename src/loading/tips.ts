const touch=matchMedia('(pointer:coarse)').matches
/** Eine Zeile unter dem Balken. Kurz genug für schmale Schirme. */
export default touch?[
  'Tippe einen Clawd an. Er wartet darauf.',
  'Momo fliegt schneller, wenn du nach unten schaust.',
  'Wer im letzten Moment ausweicht, bekommt Zeit geschenkt.',
  'Auf Dächern liegt manchmal mehr als Moos.',
  'Clawds merken sich, wer nett zu ihnen war.',
  'Perlenbögen am Himmel zeigen gute Flugwege.'
]:[
  'Klick einen Clawd an. Er wartet darauf.',
  'Auf Momo: Shift zum Losrasen, J für eine Rolle.',
  'Schau im Flug nach unten, dann stürzt sich Momo hinab.',
  'Wer im letzten Moment ausweicht, bekommt Zeit geschenkt.',
  'Auf Dächern liegt manchmal mehr als Moos.',
  'Clawds merken sich, wer nett zu ihnen war. Und wer nicht.',
  'Bleib lange still stehen. Manchmal landet jemand auf dem Hut.',
  'Perlenbögen am Himmel zeigen gute Flugwege.',
  'X im richtigen Moment, und der Gegner taumelt.',
  'Meister Terras Laden steht südlich vom Markt.'
]
