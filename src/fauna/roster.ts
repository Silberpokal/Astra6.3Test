import { mooshirsch, salzantilope, sternenreh } from './deer'
import { fuchs, glueckskatze, glutfuchs, mondkatze, rotkater, schattenkatze, schneeleopard } from './cats'
import { fleckenschwein, goldhuhn, moosschwein, wolkenschaf } from './farm'
import { ascheross, dorfziege, korallenziege, moorbueffel, steinbock, sturmyak, wildpferd, zottelrind } from './hoof'
import { dachs, feldmaus, hase, laternenigel, schneehase, seeotter, wolpertinger } from './small'
import type { Kind } from './kinds'

/** Alle neunundzwanzig Arten. Die Reihenfolge ist frei, das Biom steht in der Art; -1 lebt bei den Menschen. */
export const roster:readonly Kind[]=[mooshirsch,sternenreh,schneeleopard,schattenkatze,fuchs,steinbock,sturmyak,wildpferd,
  dachs,feldmaus,hase,laternenigel,seeotter,glutfuchs,ascheross,salzantilope,schneehase,moorbueffel,korallenziege,wolpertinger,
  moosschwein,rotkater,mondkatze,glueckskatze,wolkenschaf,zottelrind,dorfziege,fleckenschwein,goldhuhn]