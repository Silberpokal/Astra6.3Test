import { mooshirsch, sternenreh } from './deer'
import { fuchs, schattenkatze, schneeleopard } from './cats'
import { steinbock, sturmyak, wildpferd } from './hoof'
import { dachs, feldmaus, hase, laternenigel, seeotter } from './small'
import type { Kind } from './kinds'

/** Alle Arten. Die Reihenfolge ist frei, das Biom steht in der Art. */
export const roster:readonly Kind[]=[mooshirsch,sternenreh,schneeleopard,schattenkatze,fuchs,steinbock,sturmyak,wildpferd,
  dachs,feldmaus,hase,laternenigel,seeotter]
