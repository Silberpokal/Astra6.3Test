import { regions } from './contracts'

export const sites=regions.map(({x,z,arena,color})=>({x,z,name:arena as string,color:color as number}))
