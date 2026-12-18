import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface RequestProps {
  requestId?: string
  contactName?: string
  contactEmail?: string
  contactPhone?: string
  brief?: string
  submittedAt?: string
  inboxUrl?: string
}

const ink = '#231F20'
const paper = '#F4F6F7'
const accent = 'linear-gradient(115deg, #FDE68A 0%, #FFD6A5 18%, #F9A8D4 42%, #C4B5FD 66%, #7DD3FC 84%, #6EE7B7 100%)'

const NewProjectRequestEmail = (p: RequestProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{`New project request from ${p.contactName || 'someone'}`}</Preview>
    <Body style={{ backgroundColor: paper, fontFamily: 'Helvetica, Arial, sans-serif', color: ink, margin: 0 }}>
      <Container style={{ padding: '32px 28px', maxWidth: '580px' }}>
        <Text style={{ margin: '0 0 12px', fontSize: '12px', letterSpacing: '0.16em', textTransform: 'uppercase' as const }}>Rhozeland</Text>
        <Heading style={{ fontSize: '26px', lineHeight: '1.2', margin: '0 0 12px', color: ink }}>New project request</Heading>
        <Text style={{ fontSize: '15px', lineHeight: '1.5', margin: '0 0 20px' }}>
          {p.contactName || 'Someone'} sent a brief. Reply goes back to them.
        </Text>
        <Section style={{ backgroundColor: '#ffffff', backgroundImage: `linear-gradient(#ffffff, #ffffff), ${accent}`, backgroundSize: 'calc(100% - 6px) 100%, 6px 100%', backgroundPosition: 'right top, left top', backgroundRepeat: 'no-repeat', border: `1px solid ${ink}`, padding: '16px 18px' }}>
          <Text style={{ margin: '0 0 8px', fontSize: '14px' }}><strong>Name:</strong> {p.contactName || '—'}</Text>
          <Text style={{ margin: '0 0 8px', fontSize: '14px' }}><strong>Email:</strong> {p.contactEmail || '—'}</Text>
          <Text style={{ margin: '0 0 8px', fontSize: '14px' }}><strong>Phone:</strong> {p.contactPhone || '—'}</Text>
          <Text style={{ margin: '0 0 8px', fontSize: '14px' }}><strong>Submitted:</strong> {p.submittedAt || '—'}</Text>
          <Text style={{ margin: '12px 0 0', fontSize: '14px', whiteSpace: 'pre-wrap' as const }}>{p.brief || 'No brief yet.'}</Text>
        </Section>
        <Hr style={{ borderColor: ink, margin: '24px 0' }} />
        <Text style={{ fontSize: '14px', margin: 0 }}>
          Open the team inbox: {p.inboxUrl || 'https://www.rhozeland.com/team.html#/projects?tab=inbox'}
        </Text>
        <Text style={{ fontSize: '11px', margin: '8px 0 0' }}>Ref {p.requestId || '—'}</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: NewProjectRequestEmail,
  subject: (data: Record<string, any>) => `New project request — ${data?.contactName || 'Rhozeland'}`,
  to: 'collab@rhozeland.com',
  replyTo: 'collab@rhozeland.com',
  displayName: 'New project request',
  previewData: {
    requestId: '00000000-0000-0000-0000-000000000000',
    contactName: 'Ada Lovelace',
    contactEmail: 'ada@example.com',
    contactPhone: '',
    brief: 'A short film for a fall launch. Timeline: 1–3 months.',
    submittedAt: 'Thu, Dec 17, 2026',
    inboxUrl: 'https://www.rhozeland.com/team.html#/projects?tab=inbox',
  },
} satisfies TemplateEntry
