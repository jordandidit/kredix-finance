import raw from './rwandaBoundaries.json'

/**
 * Rwanda admin hierarchy from
 * https://github.com/japhetmoise/Rwanda_Administrative_Boundaries (data.json)
 */

const provinces = Array.isArray(raw?.items) ? raw.items : []

const byProvince = new Map()
for (const province of provinces) {
  const districts = new Map()
  for (const district of province.districts || []) {
    const sectors = new Map()
    for (const sector of district.sectors || []) {
      const cells = new Map()
      for (const cell of sector.cells || []) {
        cells.set(cell.name, Array.isArray(cell.villages) ? [...cell.villages] : [])
      }
      sectors.set(sector.name, cells)
    }
    districts.set(district.name, sectors)
  }
  byProvince.set(province.name, districts)
}

/** Dataset province names: East, Kigali, North, South, West */
export const RWANDA_PROVINCES = provinces.map((item) => item.name)

/** Map UI / dataset province → lending API residenceProvince string */
export const PROVINCE_TO_API = {
  East: 'Eastern Province',
  Kigali: 'Kigali',
  North: 'Northern Province',
  South: 'Southern Province',
  West: 'Western Province',
  // Legacy form slugs
  east: 'Eastern Province',
  kigali: 'Kigali',
  north: 'Northern Province',
  south: 'Southern Province',
  west: 'Western Province',
}

export function provinceLabel(name) {
  if (!name) return ''
  return PROVINCE_TO_API[name] || name
}

export function districtsOf(province) {
  const districts = byProvince.get(province)
  return districts ? [...districts.keys()].sort((a, b) => a.localeCompare(b)) : []
}

export function sectorsOf(province, district) {
  const sectors = byProvince.get(province)?.get(district)
  return sectors ? [...sectors.keys()].sort((a, b) => a.localeCompare(b)) : []
}

export function cellsOf(province, district, sector) {
  const cells = byProvince.get(province)?.get(district)?.get(sector)
  return cells ? [...cells.keys()].sort((a, b) => a.localeCompare(b)) : []
}

export function villagesOf(province, district, sector, cell) {
  const villages = byProvince.get(province)?.get(district)?.get(sector)?.get(cell)
  return villages ? [...villages].sort((a, b) => a.localeCompare(b)) : []
}

export function toSelectOptions(names) {
  return names.map((name) => ({ value: name, label: name }))
}
