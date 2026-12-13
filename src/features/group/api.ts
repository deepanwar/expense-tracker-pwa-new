import { supabase } from '@/lib/supabase'

export type Member = {
  id: string
  name: string
  email: string | null
  avatarUrl: string | null
  /** Shown to the flatmate on the settle-up page. */
  upiId: string | null
}

export type Group = {
  id: string
  name: string
  createdBy: string
  members: Member[]
}

/**
 * The flat group (MVP: one group per user; the oldest one wins), with members.
 * RLS shows only groups I belong to, and profiles of people I share a group with.
 */
export async function getMyGroup(): Promise<Group | null> {
  const { data, error } = await supabase
    .from('groups')
    .select('id, name, created_by, created_at, group_members ( joined_at, profiles ( id, full_name, email, avatar_url, upi_id ) )')
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const members = [...data.group_members]
    .sort((a, b) => a.joined_at.localeCompare(b.joined_at))
    .flatMap((m) => (m.profiles ? [m.profiles] : []))
    .map((p) => ({ id: p.id, name: p.full_name || p.email || 'Member', email: p.email, avatarUrl: p.avatar_url, upiId: p.upi_id }))
  return { id: data.id, name: data.name, createdBy: data.created_by, members }
}

/** Creates the group; a trigger adds me as its first member. */
export async function createGroup(name: string): Promise<void> {
  const { error } = await supabase.from('groups').insert({ name })
  if (error) throw error
}

/** The flatmate must have signed in once, so their profile exists. */
export async function addGroupMember(groupId: string, email: string): Promise<void> {
  const { error } = await supabase.rpc('add_group_member', { gid: groupId, member_email: email })
  if (error) throw error
}
