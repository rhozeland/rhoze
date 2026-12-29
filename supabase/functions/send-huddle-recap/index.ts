// Sends the branded huddle note. Saving a huddle never calls this. A retry skips anyone already marked sent.
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const QUADS = [
  { key: 'do', label: 'Do', urgent: true, important: true },
  { key: 'schedule', label: 'Schedule', urgent: false, important: true },
  { key: 'delegate', label: 'Delegate', urgent: true, important: false },
  { key: 'backlog', label: 'Backlog', urgent: false, important: false },
] as const

function parseJwtRole(token: string | null): string | null {
  if (!token) return null
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const padded = payload.replace(/-/g, '+').replace(/_/g, '/')
    const decoded = atob(padded + '==='.slice((padded.length + 3) % 4))
    return JSON.parse(decoded)?.role ?? null
  } catch {
    return null
  }
}

function groupsFor(tasks: Array<{ title: string; detail?: string | null; urgent: boolean | null; important: boolean | null; due_date: string | null; huddle_origin: string | null; carried_from?: string | null; done: boolean | null }>) {
  return QUADS.map((quad) => ({
    label: quad.label,
    items: tasks
      .filter((task) => !task.done && !!task.urgent === quad.urgent && !!task.important === quad.important)
      .map((task) => ({
        title: task.title,
        detail: task.detail || '',
        due: task.due_date || '',
        origin: task.huddle_origin || '',
        carriedFrom: task.carried_from || '',
      })),
  })).filter((group) => group.items.length > 0)
}

function decisionList(huddle: { decision_items?: unknown; decisions?: string | null; notes?: string | null }) {
  if (Array.isArray(huddle.decision_items) && huddle.decision_items.length) {
    return huddle.decision_items.map((item) => String(item))
  }
  const raw = huddle.decisions || huddle.notes || ''
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed.map((item) => String(item))
  } catch { /* plain text */ }
  return raw.split(/\n+/).map((item) => item.trim()).filter(Boolean)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim()
    if (!token) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const isServiceRole = parseJwtRole(token) === 'service_role'

    // Portal admins sign in. Automation calls with the service role from vault or the environment.
    if (!isServiceRole) {
      const authClient = createClient(
        Deno.env.get('SUPABASE_URL')!,
        Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!,
        { global: { headers: { Authorization: `Bearer ${token}` } } },
      )
      const { data: userData, error: userErr } = await authClient.auth.getUser()
      if (userErr || !userData.user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
      }
      const { data: isAdmin } = await supabase.from('user_roles').select('role').eq('user_id', userData.user.id).eq('role', 'admin').maybeSingle()
      if (!isAdmin) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
      }
    }

    const body = await req.json().catch(() => ({}))
    const huddleId: string | undefined = body?.huddleId
    if (!huddleId) {
      return new Response(JSON.stringify({ error: 'huddleId required' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const { data: huddle } = await supabase.from('huddles').select('id, title, notes, decisions, decision_items, notes_url, held_at, recap_sent_at').eq('id', huddleId).maybeSingle()
    if (!huddle) {
      return new Response(JSON.stringify({ error: 'huddle not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const { data: roster } = await supabase.from('huddle_roster').select('user_id, sort_order').eq('active', true).order('sort_order')
    const rosterIds = (roster ?? []).map((row) => row.user_id)
    const { data: profiles } = rosterIds.length
      ? await supabase.from('profiles').select('id, display_name, email, payment_email').in('id', rosterIds)
      : { data: [] }
    const { data: tasks } = rosterIds.length
      ? await supabase.from('tasks').select('id, title, detail, owner_id, assigned_to, urgent, important, due_date, huddle_origin, carried_from, done, scope').eq('scope', 'personal')
      : { data: [] }

    const people = (roster ?? []).map((row) => {
      const profile = (profiles ?? []).find((item) => item.id === row.user_id)
      const mine = (tasks ?? []).filter((task) => (task.assigned_to || task.owner_id) === row.user_id)
      const open = mine.filter((task) => !task.done)
      return {
        id: row.user_id,
        name: profile?.display_name || profile?.email || 'Teammate',
        email: (profile?.email || profile?.payment_email || '').toLowerCase(),
        groups: groupsFor(mine),
        openCount: open.length,
      }
    // People with only carried-over open work still get their own recap.
    }).filter((person) => person.openCount > 0)

    const heldAt = new Date(huddle.held_at as string).toLocaleString('en-CA', { timeZone: 'America/Toronto' })
    const decisions = decisionList(huddle)
    const notesUrl = (huddle.notes_url || '') as string
    const site = 'https://www.rhozeland.com'

    const { data: already } = await supabase.from('huddle_recap_sends').select('recipient_email, status').eq('huddle_id', huddleId)
    const sent = new Set((already ?? []).filter((row) => row.status === 'sent').map((row) => row.recipient_email.toLowerCase()))

    const results: Array<{ to: string; ok: boolean; skipped?: boolean; error?: string }> = []

    const deliver = async (to: string, kind: 'person' | 'team', personId: string | null, templateData: Record<string, unknown>) => {
      if (sent.has(to)) {
        results.push({ to, ok: true, skipped: true })
        return
      }
      const { error } = await supabase.functions.invoke('send-transactional-email', {
        body: {
          templateName: 'huddle-recap',
          recipientEmail: to,
          replyTo: 'collab@rhozeland.com',
          idempotencyKey: `huddle-recap-${huddle.id}-${to}`,
          templateData,
        },
      })
      await supabase.from('huddle_recap_sends').upsert({
        huddle_id: huddle.id,
        recipient_email: to,
        recipient_kind: kind,
        person_id: personId,
        status: error ? 'failed' : 'sent',
        error: error?.message ?? null,
        sent_at: new Date().toISOString(),
      }, { onConflict: 'huddle_id,recipient_email' })
      results.push({ to, ok: !error, error: error?.message })
    }

    for (const person of people) {
      if (!person.email || !person.email.includes('@')) continue
      await deliver(person.email, 'person', person.id, {
        title: huddle.title || 'Huddle recap',
        heldAt,
        decisions,
        notesUrl,
        recipientName: person.name,
        boardUrl: `${site}/team.html#/?person=${person.id}`,
        view: 'personal',
        groups: person.groups,
      })
    }

    await deliver('collab@rhozeland.com', 'team', null, {
      title: huddle.title || 'Huddle recap',
      heldAt,
      decisions,
      notesUrl,
      recipientName: 'Rhozeland',
      boardUrl: `${site}/team.html#/`,
      view: 'team',
      people: people.map((person) => ({ name: person.name, groups: person.groups })),
    })

    const failed = results.filter((row) => !row.ok)
    if (failed.length === 0) {
      await supabase.from('huddles').update({ recap_sent_at: new Date().toISOString() }).eq('id', huddleId)
    }

    return new Response(JSON.stringify({ ok: failed.length === 0, results }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (e) {
    console.error('send-huddle-recap error', e)
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})
