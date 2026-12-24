import { describe, expect, it } from '@jest/globals';
import { invitationTemplate } from './invitation';
import { paymentFailedTemplate } from './payment-failed';
import { taskAssignedTemplate } from './task-assigned';
import { verifyEmailTemplate } from './verify-email';

const evil = '<a href="https://evil.example">Click</a>';

describe('Email templates', () => {
  it.each([
    invitationTemplate({
      organizationName: evil,
      inviterName: evil,
      recipientName: evil,
      role: 'member',
      inviteUrl: 'http://localhost/i',
    }),
    taskAssignedTemplate({
      taskTitle: evil,
      taskDescription: evil,
      projectName: evil,
      assignerName: evil,
      organizationName: evil,
      priority: 'low',
      taskUrl: 'http://localhost/t',
    }),
    verifyEmailTemplate({ firstName: evil, verifyUrl: 'http://localhost/v' }),
    paymentFailedTemplate({
      organizationName: evil,
      keepUntil: 'January 1, 2027',
      billingUrl: 'http://localhost/b',
    }),
  ])('shows typed-in names as text, not as links (%#)', ({ html }) => {
    expect(html).not.toContain('<a href="https://evil');
    expect(html).toContain('&lt;a href');
  });
});
