import type { Name } from './cast'

// Wer in den Dörfern lebt und was er sagt: ein Gespräch, solange der Hüter rast, und eines danach.
type Line=[who:string,text:string]
export type Local={name:Name,hamlet:number,/** Hüter, um den es geht. */boss:number,dx:number,dz:number,before:Line[],after:Line[]}

export const locals:readonly Local[]=[
  {name:'hana',hamlet:0,boss:5,dx:2.6,dz:3.4,before:[
    ['hana','Die Mühle steht. Vierzig Jahre hat sie mich wachgehalten, und jetzt kann ich nicht schlafen.'],
    ['nami','Ist Tarou weit?'],
    ['hana','Den hörst du, bevor du ihn siehst. Spring, wenn er mäht. Nicht ducken. Springen.']],
   after:[['hana','Hörst du das? Knarzt wie mein Knie. Herrlich.'],['hana','Tarou hat das letzte Feld selbst gemäht. Ich habe ihm Tee hingestellt. Er war weg. Die Tasse leer.']]},
  {name:'shizu',hamlet:1,boss:2,dx:-2.8,dz:3,before:[
    ['shizu','Ohne Wind trocknet die Seide nicht. Ohne Seide keine Segel. Ohne Segel sitze ich hier und zähle Salz.'],
    ['nami','Wie viel ist es?'],['shizu','Viel. Silu holt sich jede Nacht einen Schritt Ufer. Warte auf die Ebbe, wenn du zu ihm gehst.']],
   after:[['shizu','Das Meer atmet wieder. Ich webe dir ein Halstuch. Deins hat mehr Löcher als Stoff.'],['nami','Es gehörte meiner Mutter.'],['shizu','Dann flicke ich es nur.']]},
  {name:'tomo',hamlet:2,boss:3,dx:2.4,dz:3.2,before:[
    ['tomo','Die Glocke läutet nur im Wind. Seit sie schweigt, verlaufen sich die Leute im Schnee.'],
    ['nami','Und Vael?'],['tomo','Läuft. Immer im Kreis, seit zehn Tagen. Du fängst ihn nicht. Du musst wissen, wo er gleich ist.']],
   after:[['tomo','Sie läutet! Gestern kamen drei zurück, die ich schon betrauert hatte.'],['tomo','Peinlich für alle. Aber schön.']]},
  {name:'iku',hamlet:9,boss:9,dx:-2.6,dz:3.2,before:[
    ['iku','Setz dich, Kind. Hier wirft seit zehn Jahren jemand keinen Schatten.'],
    ['nami','Sie kennen Kagerou?'],['iku','Sie zahlt ihren Tee. Und sie fragt nach einem Mädchen vom Blütenpass. Jedes Mal.']],
   after:[['iku','Sie war hier. Mit Gesicht diesmal.'],['iku','Zwei Tassen hat sie bestellt. Die zweite war für dich.']]},
  {name:'gon',hamlet:4,boss:1,dx:3,dz:3,before:[
    ['gon','Kein Zug im Kamin, kein Feuer. Kein Feuer, kein Gon.'],
    ['nami','Oben am Kessel brennt es doch.'],['gon','Das ist Yara. Die stürzt sich auf alles, was glänzt. Weich spät aus, dann steckt sie im Boden.']],
   after:[['gon','Feuer! Sieh dir das an, Mädchen. Es tanzt.'],['gon','Ren aus eurem Dorf hat bei mir gelernt. Hat er das erzählt? Nein? Dachte ich mir.']]},
  {name:'seki',hamlet:5,boss:4,dx:-2.6,dz:3,before:[
    ['seki','Ich zähle Sterne. Seit dem Fest fehlt jede Nacht einer. Sie fallen alle an dieselbe Stelle.'],
    ['nami','Zum Sternenfall.'],['seki','Dort schaut etwas zurück. Ich habe aufgehört, das Fernrohr dorthin zu drehen.']],
   after:[['seki','Alle wieder da. Ich habe dreimal gezählt.'],['seki','Und einer ist neu. Er ist jadegrün. Ich habe ihn Momo genannt.']]},
  {name:'koji',hamlet:6,boss:6,dx:2.6,dz:3,before:[
    ['koji','Fahr nicht raus. Die Lichter draußen sind keine Laternen.'],
    ['nami','Ich habe kein Boot.'],['koji','Umso besser. Blinkt eins vor deinem Gesicht, dann beweg dich. Sofort.']],
   after:[['koji','Der Nebel ist hoch. Man sieht den Grund, und da liegen Helme.'],['koji','Wir holen sie rauf. Jeden. Mizuchi hat lange genug allein aufgepasst.']]},
  {name:'mio',hamlet:7,boss:7,dx:-2.4,dz:3,before:[
    ['mio','Bist du die mit dem Drachen? Darf ich ihn anfassen? Beißt er? Darf ich trotzdem?'],
    ['momo','(Momo hält ihr vorsichtig ein Ohr hin.)'],
    ['mio','Oh! Weich! Kaida ist gar nicht weich. Papa sagt, da hilft nur richtig fest hauen.']],
   after:[['mio','Kaida hat mir gewinkt! Mit der ganz großen Hand!'],['nami','Und?'],['mio','Ich bin umgefallen. Vom Wind. War toll.']]},
  {name:'tetsu',hamlet:8,boss:8,dx:2.6,dz:3.2,before:[
    ['tetsu','Zähl mit: lang, kurz, kurz. So schlägt er. Seit zehn Tagen, Tag und Nacht.'],
    ['nami','Du klingst müde.'],['tetsu','Ich schlafe im Takt. Fang seine Schläge ab, dreimal, dann hört er dir zu.']],
   after:[['tetsu','Stille. Und dann heute früh ein einzelner Schlag. Ganz leise.'],['tetsu','Ich glaube, er repariert etwas.']]}
]
