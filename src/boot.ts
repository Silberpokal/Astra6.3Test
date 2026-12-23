// Erst das Vorspiel, dann das Spiel: So bewegt sich schon etwas, während der große Rest noch geladen wird.
import { loading } from './loading'

loading.progress(.03)
import('./main').catch((error:Error)=>{
  loading.fail(`Start fehlgeschlagen: ${error.message}`)
  console.error(error)
})
