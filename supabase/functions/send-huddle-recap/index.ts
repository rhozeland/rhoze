// Sends the branded huddle note. Only an admin who is signed in can ask for it.
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const quadrant = (urgent: boolean, important: boolean) =>
  urgent && important ? 'Do' : !urgent && important ? 'Schedule' : urgent && !important ? 'Delegate' : 'Backlog'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim()
    if (!token) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const authClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!,
      { global: { headers: { Authorization: `Bearer ${token}` } } },
    )
    const { data: userData, error: userErr } = await authClient.auth.getUser()
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const body = await req.json().catch(() => ({}))
    const huddleId: string | undefined = body?.huddleId
    if (!huddleId) {
      return new Response(JSON.stringify({ error: 'huddleId required' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: isAdmin } = await supabase.from('user_roles').select('role').eq('user_id', userData.user.id).eq('role', 'admin').maybeSingle()
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const { data: huddle } = await supabase.from('huddles').select('id, title, notes, held_at').eq('id', huddleId).maybeSingle()
    if (!huddle) {
      return new Response(JSON.stringify({ error: 'huddle not found' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const { data: links } = await supabase.from('huddle_items').select('task_id').eq('huddle_id', huddleId)
    const taskIds = (links ?? []).map((link) => link.task_id)
    const { data: tasks } = taskIds.length
      ? await supabase.from('tasks').select('id, title, owner_id, urgent, important, due_date').in('id', taskIds)
      : { data: [] }
    const ownerIds = Array.from(new Set((tasks ?? []).map((task) => task.owner_id)))
    const { data: profiles } = ownerIds.length
      ? await supabase.from('profiles').select('id, display_name, email, payment_email').in('id', ownerIds)
      : { data: [] }

    const people = (profiles ?? []).map((profile) => ({
      name: profile.display_name || profile.email || 'Teammate',
      email: profile.email || profile.payment_email || '',
      items: (tasks ?? [])
        .filter((task) => task.owner_id === profile.id)
        .map((task) => ({
          title: task.title,
          quadrant: quadrant(!!task.urgent, !!task.important),
          due: task.due_date || '',
        })),
    }))

    const templateData = {
      title: huddle.title || 'Huddle recap',
      notes: huddle.notes || '',
      heldAt: new Date(huddle.held_at as string).toLocaleString('en-CA', { timeZone: 'America/Toronto' }),
      people,
    }

    const recipients = new Set<string>(['collab@rhozeland.com'])
    for (const person of people) {
      if (person.email && person.email.includes('@')) recipients.add(person.email.toLowerCase())
    }

    const results: Array<{ to: string; ok: boolean; error?: string }> = []
    for (const to of recipients) {
      const { error } = await supabase.functions.invoke('send-transactional-email', {
        body: {
          templateName: 'huddle-recap',
          recipientEmail: to,
          replyTo: 'collab@rhozeland.com',
          idempotencyKey: `huddle-recap-${huddle.id}-${to}`,
          templateData,
        },
      })
      results.push({ to, ok: !error, error: error?.message })
    }

    return new Response(JSON.stringify({ ok: true, results }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (e) {
    console.error('send-huddle-recap error', e)
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})
