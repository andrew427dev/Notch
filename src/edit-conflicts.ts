import {sameJson, type Preset, type Saved} from './records.ts'

export function presetBase(preset: Preset) {
  const {version,rules}=preset.revisions.at(-1)!
  return {name:preset.name,version,rules:structuredClone(rules)}
}

export type PresetBase = ReturnType<typeof presetBase>

export function presetMatchesBase(preset: Preset | undefined, base: PresetBase | undefined) {
  const revision=preset?.revisions.at(-1)
  return !!preset && !preset.deleted && !!revision && !!base && preset.name===base.name &&
    revision.version===base.version && sameJson(revision.rules,base.rules)
}

type Holes = Saved['holes']
type Field = 'par' | 'si'
export type CourseEdit = {index:number,field:Field,base:number,value:number}
export type CourseDraft = {holeCount:number,edits:CourseEdit[]}

export function editCourse(draft: CourseDraft | undefined, current: Holes, index: number, field: Field, value: number) {
  const prior=draft?.edits.find(edit=>edit.index===index && edit.field===field)
  const edits=(draft?.edits??[]).filter(edit=>edit!==prior)
  const stored=current[index][field]
  if (value!==stored) edits.push({index,field,base:prior?.base??stored,value})
  return edits.length ? {holeCount:draft?.holeCount??current.length,edits} : undefined
}

export function reviewCourse(current: Holes, draft: CourseDraft | undefined) {
  const holes=current.map(hole=>({...hole}))
  const conflicts: CourseEdit[]=[]
  const resized=!!draft && draft.holeCount!==current.length
  for (const edit of draft?.edits??[]) {
    const hole=holes[edit.index]
    if (!hole) continue
    const stored=hole[edit.field]
    if (stored!==edit.base && stored!==edit.value) conflicts.push(edit)
    hole[edit.field]=edit.value
  }
  return {holes,conflicts,resized}
}

export function applyCourse(current: Holes, draft: CourseDraft) {
  const {holes,conflicts,resized}=reviewCourse(current,draft)
  if (resized || conflicts.length) throw Error('다른 탭에서 코스가 바뀌었습니다. 저장된 값과 내 변경을 확인하세요.')
  return holes
}
