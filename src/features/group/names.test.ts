import { describe, expect, it } from 'vitest'
import { othersLabel } from './names'

describe('othersLabel', () => {
  it('names up to two people, then counts', () => {
    expect(othersLabel([])).toBe('only you')
    expect(othersLabel(['Rahul Sharma'])).toBe('Rahul')
    expect(othersLabel(['Rahul Sharma', 'Amit', 'Neha', 'Dishant'])).toBe('Rahul, Amit +2')
  })
})
