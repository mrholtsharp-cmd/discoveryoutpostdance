import * as React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { ROSTER_COLUMNS, STUDIO_NOTIFY_EMAIL, rosterToCsv, type RosterRow } from '@/lib/registration-roster'

interface Props { rows?: RosterRow[]; invoiceNumber?: string | null }

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '640px', margin: '0 auto' }
const label = { color: '#6b7280', fontSize: '12px', margin: '8px 0 0' }
const value = { color: '#111827', fontSize: '14px', margin: '0' }
const pre = { fontFamily: 'Courier, monospace', fontSize: '11px', whiteSpace: 'pre-wrap' as const, backgroundColor: '#f3f4f6', padding: '12px', borderRadius: '6px', color: '#111827' }

const Email = ({ rows = [], invoiceNumber }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>New registration: {rows.map((r) => r.student_name).filter((v, i, a) => a.indexOf(v) === i).join(', ') || 'details inside'}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={{ fontSize: '22px', color: '#111827' }}>New registration</Heading>
        <Text style={value}>{rows.length} class registration{rows.length === 1 ? '' : 's'}{invoiceNumber ? ` · Invoice ${invoiceNumber}` : ''}</Text>
        {rows.map((r) => (
          <Section key={r.registration_id} style={{ borderTop: '1px solid #e5e7eb', marginTop: '16px', paddingTop: '8px' }}>
            {ROSTER_COLUMNS.filter((c) => r[c.key]).map((c) => (
              <React.Fragment key={c.key}>
                <Text style={label}>{c.label}</Text>
                <Text style={value}>{r[c.key]}</Text>
              </React.Fragment>
            ))}
          </Section>
        ))}
        <Text style={{ ...label, marginTop: '20px' }}>Spreadsheet rows (copy into a .csv file or paste into a spreadsheet):</Text>
        <Text style={pre}>{rosterToCsv(rows)}</Text>
        <Button href="https://discoveryoutpost.dance/admin/registrations" style={{ backgroundColor: '#111827', color: '#ffffff', padding: '10px 16px', borderRadius: '6px', fontSize: '14px' }}>
          Download full roster (admin sign-in)
        </Button>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => `New registration${d?.invoiceNumber ? ` — ${d.invoiceNumber}` : ''}`,
  displayName: 'Studio: new registration roster',
  to: STUDIO_NOTIFY_EMAIL,
  previewData: { rows: [], invoiceNumber: 'INV-TEST' },
} satisfies TemplateEntry
