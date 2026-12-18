import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Item {
  title?: string
  quadrant?: string
  due?: string
}
interface PersonGroup {
  name?: string
  items?: Item[]
}
interface RecapProps {
  title?: string
  notes?: string
  heldAt?: string
  people?: PersonGroup[]
}

const ink = '#231F20'
const paper = '#F4F6F7'
const accent = 'linear-gradient(115deg, #FDE68A 0%, #FFD6A5 18%, #F9A8D4 42%, #C4B5FD 66%, #7DD3FC 84%, #6EE7B7 100%)'

const HuddleRecapEmail = ({ title, notes, heldAt, people }: RecapProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{title || 'Huddle recap'}</Preview>
    <Body style={{ backgroundColor: paper, fontFamily: 'Helvetica, Arial, sans-serif', color: ink, margin: 0 }}>
      <Container style={{ padding: '32px 28px', maxWidth: '580px' }}>
        <Text style={{ margin: '0 0 12px', fontSize: '12px', letterSpacing: '0.16em', textTransform: 'uppercase' as const }}>Rhozeland · Toronto</Text>
        <Heading style={{ fontSize: '26px', lineHeight: '1.2', margin: '0 0 8px', color: ink }}>{title || 'Huddle recap'}</Heading>
        <Text style={{ fontSize: '13px', margin: '0 0 16px' }}>{heldAt || ''}</Text>
        {notes ? (
          <Section style={{ backgroundColor: '#FFD6A5', backgroundImage: accent, color: ink, padding: '14px 16px', marginBottom: '20px' }}>
            <Text style={{ margin: 0, fontSize: '14px', whiteSpace: 'pre-wrap' as const }}>{notes}</Text>
          </Section>
        ) : null}
        {(people || []).map((person) => (
          <Section key={person.name} style={{ backgroundColor: '#ffffff', border: `1px solid ${ink}`, padding: '14px 16px', marginBottom: '12px' }}>
            <Text style={{ margin: '0 0 8px', fontSize: '16px', fontWeight: 700 }}>{person.name || 'Teammate'}</Text>
            {(person.items || []).map((item, index) => (
              <Text key={`${person.name}-${index}`} style={{ margin: '0 0 6px', fontSize: '14px' }}>
                <strong>{item.quadrant || 'Do'}:</strong> {item.title || 'Action'}{item.due ? ` · due ${item.due}` : ''}
              </Text>
            ))}
            {(person.items || []).length === 0 && <Text style={{ margin: 0, fontSize: '14px' }}>No actions this round.</Text>}
          </Section>
        ))}
        <Hr style={{ borderColor: ink, margin: '24px 0' }} />
        <Text style={{ fontSize: '12px', margin: 0 }}>Reply to this note goes to collab@rhozeland.com.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: HuddleRecapEmail,
  subject: 'Huddle recap — Rhozeland',
  replyTo: 'collab@rhozeland.com',
  displayName: 'Huddle recap',
  previewData: {
    title: 'Huddle recap',
    heldAt: 'Thursday, December 17',
    notes: 'Ship the fall brief before Friday.',
    people: [
      { name: 'Finn', items: [{ title: 'Send the estimate', quadrant: 'Do', due: 'Dec 19' }] },
      { name: 'Ada', items: [{ title: 'Collect the references', quadrant: 'Schedule', due: '' }] },
    ],
  },
} satisfies TemplateEntry
