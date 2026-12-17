// Emails collab@ when a public project request lands. The database trigger calls this.
import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function jwtRole(token: string | null): string | null {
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  // The database trigger calls with the public key only, so trust comes from the request itself:
  // it must exist, be newly submitted, and the email is sent at most once per request.
  const isService = jwtRole(token) === 'service_role'

  try {
    const body = await req.json().catch(() => ({}))
    const requestId: string | undefined = body?.requestId
    if (!requestId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(requestId))) {
      return new Response(JSON.stringify({ error: 'requestId required' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: request } = await supabase
      .from('intake_requests')
      .select('id, contact_name, contact_email, contact_phone, message, created_at')
      .eq('id', requestId)
      .maybeSingle()

    if (!request) {
      return new Response(JSON.stringify({ skipped: true, reason: 'request not found' }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }
    if (!isService && Date.now() - new Date(request.created_at as string).getTime() > 15 * 60 * 1000) {
      return new Response(JSON.stringify({ skipped: true, reason: 'request is not new' }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }


    const replyTo = String(request.contact_email || '').includes('@') ? request.contact_email : 'collab@rhozeland.com'
    const { error } = await supabase.functions.invoke('send-transactional-email', {
      body: {
        templateName: 'new-project-request',
        recipientEmail: 'collab@rhozeland.com',
        replyTo,
        idempotencyKey: `new-project-request-${request.id}`,
        templateData: {
          requestId: request.id,
          contactName: request.contact_name,
          contactEmail: request.contact_email,
          contactPhone: request.contact_phone || '',
          brief: request.message || '',
          submittedAt: new Date(request.created_at as string).toLocaleString('en-CA', { timeZone: 'America/Toronto' }),
          inboxUrl: 'https://www.rhozeland.com/team.html#/projects?tab=inbox&req=' + request.id,
        },
      },
    })
    if (error) console.error('new project request email failed', error)
    return new Response(JSON.stringify({ ok: !error, error: error?.message }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (e) {
    console.error('notify-new-request error', e)
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})
