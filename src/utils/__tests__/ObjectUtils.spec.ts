import { describe, expect, it } from 'vitest'
import { getOwn } from '@/utils/ObjectUtils'

describe('getOwn', () => {
  it('reads what the record holds, and nothing it inherits', () => {
    expect(getOwn({ email: 'Enter your email address' }, 'email')).toBe('Enter your email address')
    expect(getOwn({ email: 'Enter your email address' }, 'constructor')).toBeUndefined()
    expect(getOwn<string>({}, 'toString')).toBeUndefined()
    expect(getOwn(undefined, 'email')).toBeUndefined()
  })
})
