/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'

export interface TemplateEntry {
  component: React.ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  to?: string
  // Where a reply should land. A project request uses the client's address.
  replyTo?: string
  displayName?: string
  previewData?: Record<string, any>
}

import { template as bookingNotification } from './discovery-call-notification.tsx'
import { template as projectCodeDelivery } from './project-code-delivery.tsx'
import { template as taskCompleted } from './task-completed.tsx'
import { template as newPledgeNotification } from './new-pledge-notification.tsx'
import { template as portalUpdate } from './portal-update.tsx'
import { template as newProjectRequest } from './new-project-request.tsx'
import { template as huddleRecap } from './huddle-recap.tsx'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'discovery-call-notification': bookingNotification,
  'project-code-delivery': projectCodeDelivery,
  'task-completed': taskCompleted,
  'new-pledge-notification': newPledgeNotification,
  'portal-update': portalUpdate,
  'new-project-request': newProjectRequest,
  'huddle-recap': huddleRecap,
}