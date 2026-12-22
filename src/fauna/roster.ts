import { mooshirsch, salzantilope, sternenreh } from './deer'
import { fuchs, glutfuchs, schattenkatze, schneeleopard } from './cats'
import { ascheross, korallenziege, moorbueffel, steinbock, sturmyak, wildpferd } from './hoof'
import { dachs, feldmaus, hase, laternenigel, schneehase, seeotter, wolpertinger } from './small'
import type { Kind } from './kinds'

/** Alle zwanzig Arten. Die Reihenfolge ist frei, das Biom steht in der Art. */
export const roster:readonly Kind[]=[mooshirsch,sternenreh,schneeleopard,schattenkatze,fuchs,steinbock,sturmyak,wildpferd,
  dachs,feldmaus,hase,laternenigel,seeotter,glutfuchs,ascheross,salzantilope,schneehase,moorbueffel,korallenziege,wolpertinger]
