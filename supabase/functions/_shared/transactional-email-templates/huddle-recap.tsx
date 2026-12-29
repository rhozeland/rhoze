import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Item {
  title?: string
  detail?: string
  due?: string
  origin?: string
  carriedFrom?: string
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
  decisions?: string[] | string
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

function asList(value: string[] | string | undefined) {
  if (!value) return []
  if (Array.isArray(value)) return value.filter(Boolean)
  return String(value).split(/\n+/).map((item) => item.trim()).filter(Boolean)
}

const BoardButton = ({ href, label }: { href?: string; label: string }) => href ? (
  <Section style={{ margin: '18px 0' }}>
    <Button href={href} style={{ backgroundColor: yellow, color: ink, padding: '12px 18px', borderRadius: '999px', fontWeight: 700, textDecoration: 'none' }}>
      {label}
    </Button>
  </Section>
) : null

const ItemCard = ({ item }: { item: Item }) => (
  <Section style={{ backgroundColor: '#ffffff', border: `1px solid ${ink}`, padding: '12px 14px', marginBottom: '8px' }}>
    <Text style={{ margin: 0, fontSize: '15px', lineHeight: '1.35', fontWeight: 700, color: ink }}>{item.title || 'Action'}</Text>
    {item.detail ? <Text style={{ margin: '4px 0 0', fontSize: '13px', lineHeight: '1.4', color: ink }}>{item.detail}</Text> : null}
    <Text style={{ margin: '6px 0 0', fontSize: '12px', color: ink }}>
      {[item.due ? `Due ${item.due}` : '', item.carriedFrom ? `Carried from ${item.carriedFrom}` : item.origin === 'carried' ? 'Carried over' : item.origin === 'new' ? 'New' : ''].filter(Boolean).join(' · ')}
    </Text>
  </Section>
)

const QuadBlock = ({ group }: { group: QuadGroup }) => {
  const items = group.items || []
  if (items.length === 0) return null
  return (
    <Section style={{ marginBottom: '16px' }}>
      <Text style={{ margin: '0 0 8px', fontSize: '12px', letterSpacing: '0.14em', textTransform: 'uppercase' as const, fontWeight: 700, color: ink }}>
        {group.label || 'Do'}
      </Text>
      {items.map((item, index) => <ItemCard key={`${group.label}-${index}`} item={item} />)}
    </Section>
  )
}

const HuddleRecapEmail = ({ title, heldAt, decisions, notesUrl, recipientName, boardUrl, view, groups, people }: RecapProps) => {
  const decisionItems = asList(decisions)
  const buttonLabel = view === 'team' ? 'Open the team boards' : 'Open your board'
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{title || 'Huddle recap'}</Preview>
      <Body style={{ backgroundColor: paper, fontFamily: 'Helvetica, Arial, sans-serif', color: ink, margin: 0 }}>
        <Section style={{ backgroundColor: ink, padding: '28px 28px 24px' }}>
          <Container style={{ maxWidth: '580px' }}>
            <Text style={{ margin: 0, fontSize: '13px', letterSpacing: '0.18em', textTransform: 'uppercase' as const, color: yellow, fontWeight: 700 }}>Rhozeland</Text>
            <Heading style={{ fontSize: '28px', lineHeight: '1.15', margin: '10px 0 6px', color: '#F4F6F7' }}>{title || 'Huddle recap'}</Heading>
            <Text style={{ fontSize: '14px', margin: 0, color: '#F4F6F7' }}>{heldAt || ''}</Text>
          </Container>
        </Section>
        <Container style={{ padding: '24px 28px 32px', maxWidth: '580px' }}>
          <Text style={{ fontSize: '15px', margin: '0 0 8px' }}>
            {view === 'team' ? 'Here is the team board after the huddle.' : `Hi ${recipientName || 'there'}, here is your board after the huddle.`}
          </Text>
          <BoardButton href={boardUrl} label={buttonLabel} />
          {decisionItems.length > 0 ? (
            <Section style={{ backgroundColor: '#ffffff', borderLeft: `4px solid ${yellow}`, padding: '14px 16px', marginBottom: '20px' }}>
              <Text style={{ margin: '0 0 8px', fontSize: '12px', letterSpacing: '0.12em', textTransform: 'uppercase' as const, fontWeight: 700 }}>Decisions</Text>
              {decisionItems.map((item) => (
                <Text key={item} style={{ margin: '0 0 6px', fontSize: '14px', lineHeight: '1.45' }}>• {item}</Text>
              ))}
              {notesUrl ? (
                <Text style={{ margin: '10px 0 0', fontSize: '13px' }}>
                  <a href={notesUrl} style={{ color: ink, fontWeight: 700 }}>Open the huddle notes</a>
                </Text>
              ) : null}
            </Section>
          ) : null}
          {view === 'team'
            ? (people || []).map((person) => (
              <Section key={person.name} style={{ marginBottom: '18px' }}>
                <Text style={{ margin: '0 0 10px', fontSize: '18px', fontWeight: 700 }}>{person.name || 'Teammate'}</Text>
                {(person.groups || []).map((group) => <QuadBlock key={`${person.name}-${group.label}`} group={group} />)}
              </Section>
            ))
            : (groups || []).map((group) => <QuadBlock key={group.label} group={group} />)}
          <BoardButton href={boardUrl} label={buttonLabel} />
          <Text style={{ fontSize: '13px', margin: '8px 0 0', lineHeight: '1.45' }}>
            If something looks off, reply to this note and it will reach the team at collab@rhozeland.com.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: HuddleRecapEmail,
  subject: (data: Record<string, unknown>) => data?.view === 'team' ? 'Team huddle recap from Rhozeland' : 'Your huddle recap from Rhozeland',
  replyTo: 'collab@rhozeland.com',
  displayName: 'Huddle recap',
  previewData: {
    title: 'Team Huddle',
    heldAt: 'Monday, December 28, 5:30 p.m.',
    decisions: [
      'Archive the old YouTube videos once they are on the website, and move videos and podcasts to the site.',
      'Vanshika finds 3 to 5 free January open mics so Cozal can show live performances.',
    ],
    notesUrl: 'https://docs.google.com/document/d/1UrkSLvl5MVXs_Xyh_5nOYgvALqQsWnFBobkxtTB5Ipg/edit',
    recipientName: 'Vanshika',
    boardUrl: 'https://www.rhozeland.com/team.html#/?person=8aa9d955-acb7-4588-894b-124ace3fe6eb',
    view: 'personal',
    groups: [
      { label: 'Do', items: [{ title: 'Find 3 to 5 free January open mics for Cozal', detail: 'Send the list to Michael and Cozal.', origin: 'new' }] },
      { label: 'Schedule', items: [{ title: 'Improve Cozal\'s pitch deck once Michael forwards it', origin: 'new' }] },
    ],
  },
} satisfies TemplateEntry
