import { supabase } from '@/lib/supabase'

export type Member = {
  id: string
  name: string
  email: string | null
  avatarUrl: string | null
  /** Shown to other members on the settle-up page. */
  upiId: string | null
}

export type Group = {
  id: string
  name: string
  archived: boolean
  members: Member[]
}

/** Every group I belong to with its members, oldest first, archived included (RLS hides other groups). */
export async function listGroups(): Promise<Group[]> {
  const { data, error } = await supabase
    .from('groups')
    .select('id, name, archived_at, group_members ( joined_at, profiles ( id, full_name, email, avatar_url, upi_id ) )')
    .order('created_at')
  if (error) throw error
  return data.map((g) => ({
    id: g.id,
    name: g.name,
    archived: g.archived_at !== null,
    members: [...g.group_members]
      .sort((a, b) => a.joined_at.localeCompare(b.joined_at))
      .flatMap((m) => (m.profiles ? [m.profiles] : []))
      .map((p) => ({
        id: p.id,
        name: p.full_name || p.email || 'Member',
        email: p.email,
        avatarUrl: p.avatar_url,
        upiId: p.upi_id,
      })),
  }))
}

/** Creates the group and returns its id; a trigger adds me as its first member. */
export async function createGroup(name: string): Promise<string> {
  const { data, error } = await supabase.from('groups').insert({ name }).select('id').single()
  if (error) throw error
  return data.id
}

export async function renameGroup(id: string, name: string): Promise<void> {
  const { error } = await supabase.from('groups').update({ name }).eq('id', id)
  if (error) throw error
}

/** Groups are never deleted. Archiving also pauses the group's recurring rules (trigger). */
export async function setGroupArchived(id: string, archived: boolean): Promise<void> {
  const { error } = await supabase
    .from('groups')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) throw error
}

/** The new member must have signed in once, so their profile exists. */
export async function addGroupMember(groupId: string, email: string): Promise<void> {
  const { error } = await supabase.rpc('add_group_member', { gid: groupId, member_email: email })
  if (error) throw error
}
