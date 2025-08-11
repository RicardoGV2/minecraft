import { BlockId, hotbarIdForNumberKey } from './Blocks'

export class Inventory {
  selected: BlockId = BlockId.Grass
  open = false
  slots: { id: BlockId, count: number }[] = [
    { id: BlockId.Grass, count: 64 },
    { id: BlockId.Dirt, count: 64 },
    { id: BlockId.Stone, count: 64 },
    { id: BlockId.Wood, count: 24 },
    { id: BlockId.Leaf, count: 24 },
    { id: BlockId.Water, count: 0 },
    { id: BlockId.Stone, count: 64 },
    { id: BlockId.Dirt, count: 64 },
    { id: BlockId.Wood, count: 24 },
  ]

  handleKey(code: string) {
    if (code.startsWith('Digit')) {
      const n = Number(code.slice(5))
      if (n >= 1 && n <= 9) {
        this.selected = hotbarIdForNumberKey(n)
      }
    }
  }

  add(id: BlockId, amount = 1) {
    const slot = this.slots.find(s => s.id === id)
    if (slot) slot.count += amount
    else this.slots.push({ id, count: amount })
  }

  remove(id: BlockId, amount = 1): boolean {
    const slot = this.slots.find(s => s.id === id)
    if (!slot || slot.count < amount) return false
    slot.count -= amount
    return true
  }

  getCount(id: BlockId): number {
    const slot = this.slots.find(s => s.id === id)
    return slot?.count ?? 0
  }
}


