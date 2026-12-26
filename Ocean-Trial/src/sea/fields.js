import * as T from 'three'
import winter from '../../assets/data/ocean/Winter.bin' with {type:'bytes'}

// Packed linear data. R = moon, G = photosphere, B = four crystals, A = crest compression.
const offset=256*256*4
if(winter.byteLength!==offset+2*64**3)throw Error('Invalid Winter.bin')
const sheet=new T.DataTexture(winter.subarray(0,offset),256,256)
sheet.wrapS=sheet.wrapT=T.RepeatWrapping
sheet.magFilter=T.LinearFilter;sheet.minFilter=T.LinearMipmapLinearFilter
sheet.generateMipmaps=sheet.needsUpdate=true
export const winterPlate={value:sheet}
export const airFlow=winter.subarray(offset)
