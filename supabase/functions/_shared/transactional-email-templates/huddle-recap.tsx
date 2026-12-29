import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Item {
  title?: string
  due?: string
  origin?: string
}
interface QuadGroup {
  label?: string
  items?: Item[]
}
interface PersonGroup {
  name?: string
  groups?: QuadGroup[]
}
interface RecapProps {
  title?: string
  heldAt?: string
  decisions?: string
  notesUrl?: string
  recipientName?: string
  boardUrl?: string
  view?: 'personal' | 'team'
  groups?: QuadGroup[]
  people?: PersonGroup[]
}

const ink = '#231F20'
const paper = '#F4F6F7'
const yellow = '#FAE704'

const ItemLine = ({ item }: { item: Item }) => (
  <Text style={{ margin: '0 0 8px', fontSize: '14px', lineHeight: '1.4', color: ink }}>
    {item.title || 'Action'}
    {item.due ? ` · due ${item.due}` : ''}
    {item.origin === 'new' ? ' · new this huddle' : item.origin === 'carried' ? ' · carried over' : ''}
  </Text>
)

const QuadBlock = ({ group }: { group: QuadGroup }) => (
  <Section style={{ marginBottom: '12px' }}>
    <Text style={{ margin: '0 0 6px', fontSize: '12px', letterSpacing: '0.12em', textTransform: 'uppercase' as const, color: ink }}>
      {group.label || 'Do'}
    </Text>
    {(group.items || []).length === 0
      ? <Text style={{ margin: 0, fontSize: '14px', color: ink }}>Nothing in this quadrant.</Text>
      : (group.items || []).map((item, index) => <ItemLine key={`${group.label}-${index}`} item={item} />)}
  </Section>
)

const HuddleRecapEmail = ({ title, heldAt, decisions, notesUrl, recipientName, boardUrl, view, groups, people }: RecapProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{title || 'Huddle recap'}</Preview>
    <Body style={{ backgroundColor: paper, fontFamily: 'Helvetica, Arial, sans-serif', color: ink, margin: 0 }}>
      <Container style={{ padding: '32px 28px', maxWidth: '580px' }}>
        <Text style={{ margin: '0 0 12px', fontSize: '12px', letterSpacing: '0.16em', textTransform: 'uppercase' as const }}>Rhozeland · Toronto</Text>
        <Heading style={{ fontSize: '26px', lineHeight: '1.2', margin: '0 0 8px', color: ink }}>{title || 'Huddle recap'}</Heading>
        <Text style={{ fontSize: '13px', margin: '0 0 16px' }}>{heldAt || ''}</Text>
        {recipientName ? (
          <Text style={{ fontSize: '15px', margin: '0 0 16px' }}>
            {view === 'team' ? 'Here is the full team board after the huddle.' : `Hi ${recipientName}, here is your board after the huddle.`}
          </Text>
        ) : null}
        {decisions ? (
          <Section style={{ backgroundColor: '#ffffff', borderLeft: `4px solid ${yellow}`, padding: '14px 16px', marginBottom: '20px' }}>
            <Text style={{ margin: '0 0 6px', fontSize: '12px', letterSpacing: '0.12em', textTransform: 'uppercase' as const }}>Key decisions</Text>
            <Text style={{ margin: 0, fontSize: '14px', lineHeight: '1.45', whiteSpace: 'pre-wrap' as const }}>{decisions}</Text>
            {notesUrl ? (
              <Text style={{ margin: '10px 0 0', fontSize: '13px' }}>
                <a href={notesUrl} style={{ color: ink, fontWeight: 700 }}>Open the huddle notes</a>
              </Text>
            ) : null}
          </Section>
        ) : null}
        {view === 'team'
          ? (people || []).map((person) => (
            <Section key={person.name} style={{ backgroundColor: '#ffffff', border: `1px solid ${ink}`, padding: '14px 16px', marginBottom: '12px' }}>
              <Text style={{ margin: '0 0 10px', fontSize: '16px', fontWeight: 700 }}>{person.name || 'Teammate'}</Text>
              {(person.groups || []).map((group) => <QuadBlock key={`${person.name}-${group.label}`} group={group} />)}
            </Section>
          ))
          : (
            <Section style={{ backgroundColor: '#ffffff', border: `1px solid ${ink}`, padding: '14px 16px', marginBottom: '12px' }}>
              {(groups || []).map((group) => <QuadBlock key={group.label} group={group} />)}
            </Section>
          )}
        {boardUrl ? (
          <Section style={{ margin: '20px 0' }}>
            <Button href={boardUrl} style={{ backgroundColor: yellow, color: ink, padding: '12px 18px', borderRadius: '999px', fontWeight: 700, textDecoration: 'none' }}>
              {view === 'team' ? 'Open the team boards' : 'Open your board'}
            </Button>
          </Section>
        ) : null}
        <Hr style={{ borderColor: ink, margin: '24px 0' }} />
        <Text style={{ fontSize: '12px', margin: 0 }}>Reply to this note goes to collab@rhozeland.com.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: HuddleRecapEmail,
  subject: (data: Record<string, unknown>) => data?.view === 'team' ? 'Team huddle recap from Rhozeland' : 'Your huddle recap from Rhozeland',
  replyTo: 'collab@rhozeland.com',
  displayName: 'Huddle recap',
  previewData: {
    title: 'Huddle recap',
    heldAt: 'Monday, December 28, 5:30 p.m.',
    decisions: 'Archive YouTube videos once live on the site. Keep Rhozeland brand separate from Curado\'s explicit AI music video.',
    notesUrl: 'https://docs.google.com/document/d/preview-huddle-notes',
    recipientName: 'Melissa Cortese',
    boardUrl: 'https://www.rhozeland.com/team.html#/?person=381a1685-94fb-4168-b30a-d0b12bc59437',
    view: 'personal',
    groups: [
      { label: 'Do', items: [{ title: 'Publish an SSR post on social media', origin: 'new' }] },
      { label: 'Schedule', items: [{ title: 'Send the Kosal social media strategy document to Michael Le', origin: 'carried' }] },
      { label: 'Delegate', items: [] },
      { label: 'Backlog', items: [] },
    ],
  },
} satisfies TemplateEntry
