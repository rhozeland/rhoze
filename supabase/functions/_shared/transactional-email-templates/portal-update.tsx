import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Preview, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const PortalUpdateEmail = ({ title, line }: { title?: string; line?: string }) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{line || 'There is an update on your project.'}</Preview>
    <Body style={{ backgroundColor: '#f4f6f7', fontFamily: 'Helvetica, Arial, sans-serif' }}>
      <Container style={{ padding: '32px 28px', maxWidth: '560px' }}>
        <Heading style={{ fontSize: '22px', fontWeight: 500, color: '#231f20' }}>{title || 'Your project'}</Heading>
        <Text style={{ fontSize: '15px', color: '#231f20', lineHeight: '1.5' }}>{line || 'There is an update waiting in your project.'}</Text>
        <Text style={{ fontSize: '13px', color: '#756f70' }}>Open rhozeland.com/dashboard to read it.</Text>
        <Text style={{ fontSize: '13px', color: '#756f70' }}>The Rhozeland team</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: PortalUpdateEmail,
  subject: (data: Record<string, any>) => data?.title ? `${data.title}: an update` : 'An update on your project',
  displayName: 'Client portal update',
  previewData: { title: 'Night Drive', line: 'Your payment is in. The project is in production.' },
} satisfies TemplateEntry
