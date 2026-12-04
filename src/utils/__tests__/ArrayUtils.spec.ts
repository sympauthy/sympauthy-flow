import { describe, expect, it } from 'vitest'
import { insertSorted } from '@/utils/ArrayUtils'

describe('insertSorted', () => {
  const compare = (a: number, b: number) => a - b

  it('inserts before the first item sorted after it, keeping the others where they are', () => {
    expect(insertSorted([1, 3, 5], 4, compare)).toEqual([1, 3, 4, 5])
    expect(insertSorted([1, 3, 5], 0, compare)).toEqual([0, 1, 3, 5])
  })

  it('appends an item sorted after them all, and after any it ties with', () => {
    expect(insertSorted([1, 3, 5], 9, compare)).toEqual([1, 3, 5, 9])
    expect(insertSorted([1, 3], 3, compare)).toEqual([1, 3, 3])
  })
})
