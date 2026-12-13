import { describe, expect, it } from 'vitest'
import type { Category } from './api'
import { pickable } from './utils'

const cat = (id: string, over: Partial<Category> = {}): Category => ({
  id,
  name: id,
  kind: 'expense',
  user_id: null,
  parent_id: null,
  icon: null,
  color: null,
  is_archived: false,
  created_at: '',
  updated_at: '',
  ...over,
})

describe('pickable', () => {
  const all = [
    cat('sys-rent'),
    cat('sys-salary', { kind: 'income' }),
    cat('my-coffee', { user_id: 'me' }),
    cat('my-old', { user_id: 'me', is_archived: true }),
    cat('mate-gym', { user_id: 'mate' }),
  ]

  it('offers my active categories first, then system ones, of the given kind', () => {
    expect(pickable(all, 'expense', 'me').map((c) => c.id)).toEqual(['my-coffee', 'sys-rent'])
  })

  it('excludes archived and flatmate categories', () => {
    const ids = pickable(all, 'expense', 'me').map((c) => c.id)
    expect(ids).not.toContain('my-old')
    expect(ids).not.toContain('mate-gym')
  })

  it('filters by kind', () => {
    expect(pickable(all, 'income', 'me').map((c) => c.id)).toEqual(['sys-salary'])
  })
})
