import type { Kind } from './foe'
import { pirscher, widder, wolf } from './kinds/beasts'
import { kroete, manta, spucker } from './kinds/casters'
import { bohrer, mantis, waechter } from './kinds/guards'
import { brocken, krebs } from './kinds/heavies'
import { fetzen, klinge, schuetze } from './kinds/shades'

/** Alle Arten: erst die Schatten, dann nach Biom. */
export const kinds:Kind[]=[fetzen,klinge,schuetze,pirscher,brocken,spucker,bohrer,wolf,manta,waechter,kroete,krebs,widder,mantis]
