import {isTurkish} from '../i18n/i18n.js'
// Save files, item icons and deck models share the original cargo IDs.
const names={
 'Kahve':'Coffee', 'Bakır kablo':'Copper wire', 'Takım çantası':'Tool kit',
 'İlk yardım seti':'First aid kit', 'Konserve':'Canned food', 'Yedek parça':'Spare parts',
 'Halat':'Rope', 'Pil':'Battery', 'Motor yağı':'Engine oil', 'Mazot':'Diesel', 'Tatlı su':'Fresh water'
}
export const itemName=id=>isTurkish()?id:names[id]??id
