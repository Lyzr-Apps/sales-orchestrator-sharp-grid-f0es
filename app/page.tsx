'use client'

import { useState, useCallback, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  RiDashboardLine,
  RiMailLine,
  RiSettings3Line,
  RiSearchLine,
  RiSendPlaneLine,
  RiCheckboxCircleLine,
  RiCloseCircleLine,
  RiBuilding2Line,
  RiUserLine,
  RiGlobalLine,
  RiBuilding4Line,
  RiArrowLeftLine,
  RiRefreshLine,
  RiMenuLine,
  RiMenuFoldLine,
  RiEditLine,
  RiMailSendLine,
  RiErrorWarningLine,
  RiTimeLine,
  RiBarChartBoxLine,
} from 'react-icons/ri'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MANAGER_AGENT_ID = '6993491355d3a529a5b84e11'
const EMAIL_AGENT_ID = '6993492522c48558e5edebd0'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Prospect {
  company_name: string
  website: string
  industry: string
  company_size: string
  location: string
  icp_match_score: number
  key_signals: string
  recent_news: string
  pain_points: string
  growth_signals: string
  key_contacts: string
  industry_trends: string
  tech_stack: string
  research_summary: string
  recipient_name: string
  recipient_email: string
  recipient_role: string
  subject_line: string
  email_body: string
  personalization_notes: string
}

interface ManagerResponse {
  campaign_id: string
  campaign_status: string
  prospects: Prospect[]
  total_prospects: number
  campaign_summary: string
}

interface DeliveryItem {
  recipient_email: string
  recipient_name: string
  company_name: string
  subject_line: string
  status: string
  timestamp: string
  error_message: string
}

interface DeliveryResponse {
  delivery_report: DeliveryItem[]
  total_sent: number
  total_failed: number
  summary: string
}

interface CampaignRecord {
  id: string
  name: string
  status: 'Draft' | 'Sent' | 'Partial'
  prospectCount: number
  date: string
  industries: string[]
}

type Screen = 'dashboard' | 'review' | 'confirmation'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseAgentResponse(result: any): any {
  try {
    let data = result?.response?.result
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data)
      } catch {
        const jsonMatch = data.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          data = JSON.parse(jsonMatch[0])
        }
      }
    }
    if (data && typeof data === 'object' && data.result && typeof data.result === 'object') {
      data = data.result
    }
    return data
  } catch (error) {
    console.error('Failed to parse agent response:', error)
    return null
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function getScoreBadgeClass(score: number): string {
  if (score >= 80) return 'bg-green-600/20 text-green-800 border-green-600/30'
  if (score >= 60) return 'bg-amber-500/20 text-amber-800 border-amber-500/30'
  return 'bg-muted text-muted-foreground border-muted'
}

function getStatusBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  const s = status?.toLowerCase() ?? ''
  if (s === 'sent' || s === 'success' || s === 'delivered') return 'default'
  if (s === 'failed' || s === 'error') return 'destructive'
  if (s === 'partial') return 'secondary'
  return 'outline'
}

// ---------------------------------------------------------------------------
// Sample data
// ---------------------------------------------------------------------------

const SAMPLE_PROSPECTS: Prospect[] = [
  {
    company_name: 'TechVista Solutions',
    website: 'https://techvista.com',
    industry: 'SaaS',
    company_size: '150-500',
    location: 'San Francisco, CA',
    icp_match_score: 92,
    key_signals: 'Recently raised Series B funding of $45M. Expanding sales team by 40%.',
    recent_news: 'TechVista announced a new AI-powered analytics module and partnership with Snowflake.',
    pain_points: 'Struggling with lead qualification at scale. Current CRM lacks automation capabilities.',
    growth_signals: 'Revenue grew 180% YoY. Opened new offices in Austin and London.',
    key_contacts: 'Sarah Chen (VP Sales), Mark Rivera (CRO), Lisa Park (Head of Growth)',
    industry_trends: 'SaaS companies investing heavily in AI/ML integration and product-led growth strategies.',
    tech_stack: 'Salesforce, HubSpot, Slack, AWS, Snowflake, dbt',
    research_summary: 'TechVista is a high-growth SaaS company with strong ICP fit. Their rapid expansion creates immediate need for scalable outreach solutions. Recent funding gives budget for new tools.',
    recipient_name: 'Sarah Chen',
    recipient_email: 'sarah.chen@techvista.com',
    recipient_role: 'VP of Sales',
    subject_line: 'Scaling outreach for TechVista\'s next growth phase',
    email_body: 'Hi Sarah,\n\nCongratulations on TechVista\'s impressive Series B raise! With your team growing 40%, I imagine scaling personalized outreach while maintaining quality is top of mind.\n\nWe\'ve helped similar SaaS companies like yours automate prospect research and email personalization, resulting in 3x higher response rates.\n\nWould you have 15 minutes this week to explore how we could support TechVista\'s expansion?\n\nBest regards',
    personalization_notes: 'Reference Series B funding, team expansion, and pain point around lead qualification at scale.',
  },
  {
    company_name: 'DataBridge Analytics',
    website: 'https://databridge.io',
    industry: 'Data Analytics',
    company_size: '200-800',
    location: 'New York, NY',
    icp_match_score: 85,
    key_signals: 'Hired new CRO from Salesforce. Launching enterprise tier Q2.',
    recent_news: 'DataBridge won "Best Analytics Platform" at TechCrunch Disrupt. Expanding into EU market.',
    pain_points: 'Manual prospect research consuming 60% of SDR time. Low email personalization rates.',
    growth_signals: 'Customer base doubled in 18 months. Enterprise pipeline up 200%.',
    key_contacts: 'James Whitfield (CRO), Anna Kowalski (VP Marketing), David Okafor (SDR Manager)',
    industry_trends: 'Data analytics firms shifting to self-serve models while building enterprise sales motions.',
    tech_stack: 'Outreach.io, Salesforce, Looker, GCP, Segment',
    research_summary: 'DataBridge is transitioning from PLG to enterprise sales. New CRO hire signals investment in outbound. Strong fit for automated prospecting tools.',
    recipient_name: 'James Whitfield',
    recipient_email: 'j.whitfield@databridge.io',
    recipient_role: 'Chief Revenue Officer',
    subject_line: 'Accelerating DataBridge\'s enterprise push',
    email_body: 'Hi James,\n\nWelcome to DataBridge! Having built enterprise sales at Salesforce, you know the importance of efficient prospect research.\n\nI noticed your SDR team spends significant time on manual research. Our platform automates this entirely, freeing your team to focus on high-value conversations.\n\nGiven your enterprise tier launch in Q2, timing could be perfect. Open to a quick chat?\n\nBest',
    personalization_notes: 'Reference new CRO role, Salesforce background, Q2 enterprise tier launch.',
  },
  {
    company_name: 'GreenLeaf Sustainability',
    website: 'https://greenleaf.co',
    industry: 'CleanTech',
    company_size: '50-200',
    location: 'Austin, TX',
    icp_match_score: 71,
    key_signals: 'Won government contract for carbon tracking. Hiring 5 sales reps.',
    recent_news: 'GreenLeaf partnered with Microsoft for Sustainability Cloud integration.',
    pain_points: 'Small sales team struggling to reach enough prospects. Need automation to compete with larger players.',
    growth_signals: 'ARR crossed $5M milestone. Government contracts expanding addressable market.',
    key_contacts: 'Maria Gonzalez (CEO), Tom Baker (Head of Sales)',
    industry_trends: 'CleanTech sector seeing massive investment influx. ESG compliance driving enterprise adoption.',
    tech_stack: 'HubSpot, Google Workspace, Azure',
    research_summary: 'GreenLeaf is a growing CleanTech company with limited sales resources. Government contracts provide stability but they need to scale outbound to capture enterprise market.',
    recipient_name: 'Tom Baker',
    recipient_email: 'tom@greenleaf.co',
    recipient_role: 'Head of Sales',
    subject_line: 'Helping GreenLeaf scale outreach with a lean team',
    email_body: 'Hi Tom,\n\nImpressive growth at GreenLeaf - crossing $5M ARR while maintaining a lean team shows great execution.\n\nWith 5 new sales hires coming on board, I\'d love to show you how our platform can help each rep be 3x more productive from day one with automated prospect research and personalized outreach.\n\nWorth a 15-minute call this week?\n\nBest',
    personalization_notes: 'Reference lean team, $5M ARR milestone, upcoming hires needing to ramp quickly.',
  },
]

const SAMPLE_DELIVERY: DeliveryItem[] = [
  {
    recipient_email: 'sarah.chen@techvista.com',
    recipient_name: 'Sarah Chen',
    company_name: 'TechVista Solutions',
    subject_line: 'Scaling outreach for TechVista\'s next growth phase',
    status: 'Sent',
    timestamp: '2025-02-16T10:30:00Z',
    error_message: '',
  },
  {
    recipient_email: 'j.whitfield@databridge.io',
    recipient_name: 'James Whitfield',
    company_name: 'DataBridge Analytics',
    subject_line: 'Accelerating DataBridge\'s enterprise push',
    status: 'Sent',
    timestamp: '2025-02-16T10:30:05Z',
    error_message: '',
  },
  {
    recipient_email: 'tom@greenleaf.co',
    recipient_name: 'Tom Baker',
    company_name: 'GreenLeaf Sustainability',
    subject_line: 'Helping GreenLeaf scale outreach with a lean team',
    status: 'Failed',
    timestamp: '2025-02-16T10:30:10Z',
    error_message: 'Recipient domain not found',
  },
]

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function TagInput({
  label,
  icon,
  tags,
  onAdd,
  onRemove,
  placeholder,
  variant = 'default',
}: {
  label: string
  icon: React.ReactNode
  tags: string[]
  onAdd: (tag: string) => void
  onRemove: (index: number) => void
  placeholder: string
  variant?: 'default' | 'warning'
}) {
  const [inputValue, setInputValue] = useState('')

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && inputValue.trim()) {
        e.preventDefault()
        onAdd(inputValue.trim())
        setInputValue('')
      }
    },
    [inputValue, onAdd]
  )

  return (
    <div className="space-y-2">
      <Label className="font-sans text-sm font-medium flex items-center gap-2">
        {icon}
        {label}
      </Label>
      <Input
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="bg-background border-border/50 focus:border-primary"
      />
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {tags.map((tag, idx) => (
            <Badge
              key={idx}
              variant={variant === 'warning' ? 'destructive' : 'secondary'}
              className={cn('cursor-pointer text-xs', variant === 'warning' ? 'bg-red-100 text-red-700 hover:bg-red-200 border-red-300' : '')}
              onClick={() => onRemove(idx)}
            >
              {tag} x
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

function ProspectCard({
  prospect,
  isSelected,
  isApproved,
  onSelect,
  onToggleApproval,
}: {
  prospect: Prospect
  isSelected: boolean
  isApproved: boolean
  onSelect: () => void
  onToggleApproval: () => void
}) {
  const score = prospect?.icp_match_score ?? 0
  return (
    <Card
      className={cn('cursor-pointer transition-all duration-200 border', isSelected ? 'border-primary shadow-md ring-1 ring-primary/30' : 'border-border/40 hover:border-primary/40 hover:shadow-sm')}
      onClick={onSelect}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h4 className="font-serif font-semibold text-sm truncate">{prospect?.company_name ?? 'Unknown'}</h4>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">{prospect?.recipient_name ?? ''} - {prospect?.recipient_role ?? ''}</p>
          </div>
          <Badge variant="outline" className={cn('text-xs shrink-0 border', getScoreBadgeClass(score))}>
            {score}%
          </Badge>
        </div>
        <div className="flex items-center gap-2 mt-2">
          <Badge variant="secondary" className="text-xs">{prospect?.industry ?? 'N/A'}</Badge>
          <span className="text-xs text-muted-foreground truncate">{prospect?.location ?? ''}</span>
        </div>
        <div className="flex items-center justify-between mt-3 pt-2 border-t border-border/30">
          <span className="text-xs text-muted-foreground">{prospect?.company_size ?? ''} employees</span>
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <Label className="text-xs text-muted-foreground">Approve</Label>
            <Switch checked={isApproved} onCheckedChange={onToggleApproval} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ProspectDetail({
  prospect,
  editedSubject,
  editedBody,
  editedEmail,
  onSubjectChange,
  onBodyChange,
  onEmailChange,
}: {
  prospect: Prospect
  editedSubject: string
  editedBody: string
  editedEmail: string
  onSubjectChange: (v: string) => void
  onBodyChange: (v: string) => void
  onEmailChange: (v: string) => void
}) {
  const score = prospect?.icp_match_score ?? 0
  return (
    <div className="space-y-6">
      {/* Company header */}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-serif text-xl font-semibold">{prospect?.company_name ?? 'Unknown Company'}</h3>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-sm text-muted-foreground flex items-center gap-1">
              <RiBuilding4Line className="w-3.5 h-3.5" />
              {prospect?.industry ?? 'N/A'}
            </span>
            <span className="text-sm text-muted-foreground flex items-center gap-1">
              <RiGlobalLine className="w-3.5 h-3.5" />
              {prospect?.location ?? 'N/A'}
            </span>
            <span className="text-sm text-muted-foreground flex items-center gap-1">
              <RiUserLine className="w-3.5 h-3.5" />
              {prospect?.company_size ?? 'N/A'} employees
            </span>
          </div>
          {prospect?.website && (
            <a href={prospect.website} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline mt-1 inline-block">
              {prospect.website}
            </a>
          )}
        </div>
        <Badge variant="outline" className={cn('text-sm px-3 py-1 border', getScoreBadgeClass(score))}>
          ICP Match: {score}%
        </Badge>
      </div>

      <Separator />

      {/* Research tabs */}
      <Tabs defaultValue="research" className="w-full">
        <TabsList className="w-full grid grid-cols-3">
          <TabsTrigger value="research">Research</TabsTrigger>
          <TabsTrigger value="signals">Signals</TabsTrigger>
          <TabsTrigger value="contacts">Contacts & Tech</TabsTrigger>
        </TabsList>

        <TabsContent value="research" className="mt-4 space-y-4">
          <Card className="border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm">Research Summary</CardTitle>
            </CardHeader>
            <CardContent>{renderMarkdown(prospect?.research_summary ?? '')}</CardContent>
          </Card>
          <Card className="border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm">Recent News</CardTitle>
            </CardHeader>
            <CardContent>{renderMarkdown(prospect?.recent_news ?? '')}</CardContent>
          </Card>
          <Card className="border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm">Industry Trends</CardTitle>
            </CardHeader>
            <CardContent>{renderMarkdown(prospect?.industry_trends ?? '')}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="signals" className="mt-4 space-y-4">
          <Card className="border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm">Key Signals</CardTitle>
            </CardHeader>
            <CardContent>{renderMarkdown(prospect?.key_signals ?? '')}</CardContent>
          </Card>
          <Card className="border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm">Pain Points</CardTitle>
            </CardHeader>
            <CardContent>{renderMarkdown(prospect?.pain_points ?? '')}</CardContent>
          </Card>
          <Card className="border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm">Growth Signals</CardTitle>
            </CardHeader>
            <CardContent>{renderMarkdown(prospect?.growth_signals ?? '')}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contacts" className="mt-4 space-y-4">
          <Card className="border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm">Key Contacts</CardTitle>
            </CardHeader>
            <CardContent>{renderMarkdown(prospect?.key_contacts ?? '')}</CardContent>
          </Card>
          <Card className="border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm">Tech Stack</CardTitle>
            </CardHeader>
            <CardContent>{renderMarkdown(prospect?.tech_stack ?? '')}</CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Separator />

      {/* Email preview / editor */}
      <div className="space-y-4">
        <h4 className="font-serif font-semibold flex items-center gap-2">
          <RiEditLine className="w-4 h-4" />
          Email Draft
        </h4>
        <div className="space-y-3">
          <div>
            <Label className="text-xs text-muted-foreground">Recipient</Label>
            <div className="flex gap-2 mt-1">
              <Input
                value={editedEmail}
                onChange={(e) => onEmailChange(e.target.value)}
                className="bg-background border-border/50 text-sm"
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">{prospect?.recipient_name ?? ''} - {prospect?.recipient_role ?? ''}</p>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Subject Line</Label>
            <Input
              value={editedSubject}
              onChange={(e) => onSubjectChange(e.target.value)}
              className="bg-background border-border/50 text-sm mt-1"
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Email Body</Label>
            <Textarea
              value={editedBody}
              onChange={(e) => onBodyChange(e.target.value)}
              rows={10}
              className="bg-background border-border/50 text-sm mt-1 leading-relaxed"
            />
          </div>
          {prospect?.personalization_notes && (
            <div className="bg-accent/10 rounded-md p-3 border border-accent/20">
              <p className="text-xs font-medium text-accent-foreground mb-1">Personalization Notes</p>
              <p className="text-xs text-muted-foreground">{prospect.personalization_notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function MetricCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode
  label: string
  value: number | string
  color: string
}) {
  return (
    <Card className="border-border/40">
      <CardContent className="p-6 flex items-center gap-4">
        <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center', color)}>
          {icon}
        </div>
        <div>
          <p className="text-2xl font-serif font-bold">{value}</p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function SkeletonProspectCards() {
  return (
    <div className="space-y-4 p-4">
      {[1, 2, 3, 4].map((n) => (
        <Card key={n} className="border-border/40">
          <CardContent className="p-4 space-y-3">
            <div className="flex justify-between">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-5 w-12 rounded-full" />
            </div>
            <Skeleton className="h-3 w-1/2" />
            <div className="flex gap-2">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-3 w-20" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function SkeletonDetail() {
  return (
    <div className="space-y-6 p-6">
      <div className="flex justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-8 w-28 rounded-full" />
      </div>
      <Separator />
      <Skeleton className="h-8 w-full" />
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      <Separator />
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

export default function Page() {
  // Navigation
  const [currentScreen, setCurrentScreen] = useState<Screen>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // ICP form
  const [industries, setIndustries] = useState<string[]>([])
  const [sizeMin, setSizeMin] = useState('50')
  const [sizeMax, setSizeMax] = useState('1000')
  const [geographies, setGeographies] = useState<string[]>([])
  const [roles, setRoles] = useState<string[]>([])
  const [competitors, setCompetitors] = useState<string[]>([])

  // Campaign generation
  const [generating, setGenerating] = useState(false)
  const [generationError, setGenerationError] = useState<string | null>(null)

  // Prospects
  const [prospects, setProspects] = useState<Prospect[]>([])
  const [campaignId, setCampaignId] = useState('')
  const [campaignSummary, setCampaignSummary] = useState('')
  const [selectedProspectIndex, setSelectedProspectIndex] = useState(0)
  const [approvedMap, setApprovedMap] = useState<Record<number, boolean>>({})
  const [editedSubjects, setEditedSubjects] = useState<Record<number, string>>({})
  const [editedBodies, setEditedBodies] = useState<Record<number, string>>({})
  const [editedEmails, setEditedEmails] = useState<Record<number, string>>({})

  // Sending
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)

  // Delivery results
  const [deliveryReport, setDeliveryReport] = useState<DeliveryItem[]>([])
  const [totalSent, setTotalSent] = useState(0)
  const [totalFailed, setTotalFailed] = useState(0)
  const [deliverySummary, setDeliverySummary] = useState('')

  // Campaign history
  const [campaignHistory, setCampaignHistory] = useState<CampaignRecord[]>([])

  // Active agent
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  // Populate sample data
  useEffect(() => {
    if (showSampleData) {
      setIndustries(['SaaS', 'Data Analytics', 'CleanTech'])
      setGeographies(['San Francisco, CA', 'New York, NY', 'Austin, TX'])
      setRoles(['VP Sales', 'CRO', 'Head of Sales'])
      setCompetitors(['CompetitorA', 'CompetitorB'])
      setSizeMin('50')
      setSizeMax('1000')
      setProspects(SAMPLE_PROSPECTS)
      setCampaignId('sample-campaign-001')
      setCampaignSummary('Sample campaign targeting high-growth tech companies in key US markets.')
      const initialApproved: Record<number, boolean> = {}
      const initialSubjects: Record<number, string> = {}
      const initialBodies: Record<number, string> = {}
      const initialEmails: Record<number, string> = {}
      SAMPLE_PROSPECTS.forEach((p, i) => {
        initialApproved[i] = i < 2
        initialSubjects[i] = p.subject_line
        initialBodies[i] = p.email_body
        initialEmails[i] = p.recipient_email
      })
      setApprovedMap(initialApproved)
      setEditedSubjects(initialSubjects)
      setEditedBodies(initialBodies)
      setEditedEmails(initialEmails)
      setDeliveryReport(SAMPLE_DELIVERY)
      setTotalSent(2)
      setTotalFailed(1)
      setDeliverySummary('2 of 3 emails delivered successfully. 1 failed due to invalid domain.')
      setCampaignHistory([
        { id: 'hist-1', name: 'Q1 Enterprise Push', status: 'Sent', prospectCount: 12, date: '2025-02-10', industries: ['SaaS', 'FinTech'] },
        { id: 'hist-2', name: 'CleanTech Outreach', status: 'Partial', prospectCount: 8, date: '2025-02-05', industries: ['CleanTech'] },
        { id: 'hist-3', name: 'Series A Targets', status: 'Draft', prospectCount: 5, date: '2025-01-28', industries: ['AI/ML', 'DevTools'] },
      ])
    } else {
      setIndustries([])
      setGeographies([])
      setRoles([])
      setCompetitors([])
      setSizeMin('50')
      setSizeMax('1000')
      setProspects([])
      setCampaignId('')
      setCampaignSummary('')
      setApprovedMap({})
      setEditedSubjects({})
      setEditedBodies({})
      setEditedEmails({})
      setDeliveryReport([])
      setTotalSent(0)
      setTotalFailed(0)
      setDeliverySummary('')
    }
  }, [showSampleData])

  // ---------------------------------------------------------------------------
  // Generate campaign
  // ---------------------------------------------------------------------------
  const handleGenerateCampaign = useCallback(async () => {
    if (industries.length === 0) {
      setGenerationError('Please add at least one target industry.')
      return
    }
    setGenerating(true)
    setGenerationError(null)
    setActiveAgentId(MANAGER_AGENT_ID)
    setStatusMessage('Discovering and researching prospects...')

    const message = `Find companies matching these ICP criteria:
Industries: ${industries.join(', ')}
Company Size: ${sizeMin} to ${sizeMax} employees
Geographies: ${geographies.length > 0 ? geographies.join(', ') : 'Any'}
Target Roles: ${roles.length > 0 ? roles.join(', ') : 'Any decision-maker'}
Competitors to Exclude: ${competitors.length > 0 ? competitors.join(', ') : 'None'}

Please discover matching companies, research them thoroughly, and generate personalized outreach emails for each.`

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID)
      if (result.success) {
        const data = parseAgentResponse(result) as ManagerResponse | null
        if (data) {
          const prospectList = Array.isArray(data?.prospects) ? data.prospects : []
          setProspects(prospectList)
          setCampaignId(data?.campaign_id ?? '')
          setCampaignSummary(data?.campaign_summary ?? '')
          const initialApproved: Record<number, boolean> = {}
          const initialSubjects: Record<number, string> = {}
          const initialBodies: Record<number, string> = {}
          const initialEmails: Record<number, string> = {}
          prospectList.forEach((p, i) => {
            initialApproved[i] = true
            initialSubjects[i] = p?.subject_line ?? ''
            initialBodies[i] = p?.email_body ?? ''
            initialEmails[i] = p?.recipient_email ?? ''
          })
          setApprovedMap(initialApproved)
          setEditedSubjects(initialSubjects)
          setEditedBodies(initialBodies)
          setEditedEmails(initialEmails)
          setSelectedProspectIndex(0)
          setCurrentScreen('review')
          setStatusMessage(null)
        } else {
          setGenerationError('Received an unexpected response format from the agent. Please try again.')
        }
      } else {
        setGenerationError(result?.error ?? 'Failed to generate campaign. Please try again.')
      }
    } catch (err: any) {
      setGenerationError(err?.message ?? 'An unexpected error occurred.')
    } finally {
      setGenerating(false)
      setActiveAgentId(null)
    }
  }, [industries, sizeMin, sizeMax, geographies, roles, competitors])

  // ---------------------------------------------------------------------------
  // Send emails
  // ---------------------------------------------------------------------------
  const approvedIndices = Object.entries(approvedMap)
    .filter(([, v]) => v)
    .map(([k]) => parseInt(k, 10))
    .filter((i) => i < prospects.length)

  const handleSendEmails = useCallback(async () => {
    if (approvedIndices.length === 0) return
    setSending(true)
    setSendError(null)
    setActiveAgentId(EMAIL_AGENT_ID)
    setStatusMessage('Sending approved emails...')

    const approvedEmails = approvedIndices.map((i) => ({
      recipient_email: editedEmails[i] ?? prospects[i]?.recipient_email ?? '',
      recipient_name: prospects[i]?.recipient_name ?? '',
      subject_line: editedSubjects[i] ?? prospects[i]?.subject_line ?? '',
      email_body: editedBodies[i] ?? prospects[i]?.email_body ?? '',
      company_name: prospects[i]?.company_name ?? '',
    }))

    const emailMessage = `Send the following approved emails:\n${approvedEmails.map((e) => `- To: ${e.recipient_email}\n  Name: ${e.recipient_name}\n  Company: ${e.company_name}\n  Subject: ${e.subject_line}\n  Body: ${e.email_body}`).join('\n\n')}`

    try {
      const result = await callAIAgent(emailMessage, EMAIL_AGENT_ID)
      if (result.success) {
        const data = parseAgentResponse(result) as DeliveryResponse | null
        if (data) {
          const report = Array.isArray(data?.delivery_report) ? data.delivery_report : []
          setDeliveryReport(report)
          setTotalSent(data?.total_sent ?? 0)
          setTotalFailed(data?.total_failed ?? 0)
          setDeliverySummary(data?.summary ?? '')
          const sentCount = data?.total_sent ?? 0
          const failedCount = data?.total_failed ?? 0
          const campaignStatus: 'Sent' | 'Partial' | 'Draft' = failedCount === 0 ? 'Sent' : sentCount > 0 ? 'Partial' : 'Draft'
          setCampaignHistory((prev) => [
            {
              id: campaignId || `campaign-${Date.now()}`,
              name: `${industries.join(', ')} Outreach`,
              status: campaignStatus,
              prospectCount: approvedEmails.length,
              date: new Date().toISOString().split('T')[0],
              industries: [...industries],
            },
            ...prev,
          ])
          setCurrentScreen('confirmation')
          setStatusMessage(null)
        } else {
          setSendError('Received an unexpected response format. Please try again.')
        }
      } else {
        setSendError(result?.error ?? 'Failed to send emails. Please try again.')
      }
    } catch (err: any) {
      setSendError(err?.message ?? 'An unexpected error occurred.')
    } finally {
      setSending(false)
      setActiveAgentId(null)
    }
  }, [approvedIndices, editedEmails, editedSubjects, editedBodies, prospects, campaignId, industries])

  // Toggle all
  const handleToggleAll = useCallback(
    (checked: boolean) => {
      const newMap: Record<number, boolean> = {}
      prospects.forEach((_, i) => {
        newMap[i] = checked
      })
      setApprovedMap(newMap)
    },
    [prospects]
  )

  const allApproved = prospects.length > 0 && prospects.every((_, i) => approvedMap[i])

  const handleBackToDashboard = useCallback(() => {
    setCurrentScreen('dashboard')
    setStatusMessage(null)
    setGenerationError(null)
    setSendError(null)
  }, [])

  // ---------------------------------------------------------------------------
  // Sidebar
  // ---------------------------------------------------------------------------
  const sidebarNav = (
    <div className={cn('flex flex-col h-full bg-card border-r border-border/30 transition-all duration-300', sidebarOpen ? 'w-56' : 'w-14')}>
      <div className="p-4 flex items-center justify-between border-b border-border/30">
        {sidebarOpen && <h2 className="font-serif font-bold text-sm tracking-wide">Sales Outreach</h2>}
        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setSidebarOpen(!sidebarOpen)}>
          {sidebarOpen ? <RiMenuFoldLine className="w-4 h-4" /> : <RiMenuLine className="w-4 h-4" />}
        </Button>
      </div>
      <nav className="flex-1 py-4 space-y-1 px-2">
        <Button
          variant={currentScreen === 'dashboard' ? 'secondary' : 'ghost'}
          className={cn('w-full justify-start gap-3', !sidebarOpen && 'justify-center px-0')}
          onClick={handleBackToDashboard}
        >
          <RiDashboardLine className="w-4 h-4 shrink-0" />
          {sidebarOpen && <span className="text-sm">Dashboard</span>}
        </Button>
        <Button
          variant={currentScreen === 'review' ? 'secondary' : 'ghost'}
          className={cn('w-full justify-start gap-3', !sidebarOpen && 'justify-center px-0')}
          disabled={prospects.length === 0}
          onClick={() => prospects.length > 0 && setCurrentScreen('review')}
        >
          <RiMailLine className="w-4 h-4 shrink-0" />
          {sidebarOpen && <span className="text-sm">Campaigns</span>}
        </Button>
        <Button
          variant={currentScreen === 'confirmation' ? 'secondary' : 'ghost'}
          className={cn('w-full justify-start gap-3', !sidebarOpen && 'justify-center px-0')}
          disabled={deliveryReport.length === 0}
          onClick={() => deliveryReport.length > 0 && setCurrentScreen('confirmation')}
        >
          <RiBarChartBoxLine className="w-4 h-4 shrink-0" />
          {sidebarOpen && <span className="text-sm">Results</span>}
        </Button>
      </nav>

      {/* Agent status */}
      <div className="p-3 border-t border-border/30">
        {sidebarOpen && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Agents</p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <div className={cn('w-2 h-2 rounded-full', activeAgentId === MANAGER_AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30')} />
                <span className="text-xs text-muted-foreground">Outreach Manager</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={cn('w-2 h-2 rounded-full', activeAgentId === EMAIL_AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30')} />
                <span className="text-xs text-muted-foreground">Email Delivery</span>
              </div>
            </div>
          </div>
        )}
        {!sidebarOpen && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex flex-col items-center gap-1">
                  <div className={cn('w-2.5 h-2.5 rounded-full', activeAgentId ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30')} />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right">
                <p className="text-xs">{activeAgentId ? 'Agent active' : 'Agents idle'}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    </div>
  )

  // ---------------------------------------------------------------------------
  // Screen: Dashboard
  // ---------------------------------------------------------------------------
  const dashboardScreen = (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-serif text-2xl font-bold tracking-tight">Sales Outreach Command Center</h1>
            <p className="text-sm text-muted-foreground mt-1">Define your Ideal Customer Profile and launch targeted campaigns</p>
          </div>
          <div className="flex items-center gap-3">
            <Label htmlFor="sample-toggle" className="text-sm text-muted-foreground">Sample Data</Label>
            <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} />
          </div>
        </div>

        {/* Status messages */}
        {statusMessage && (
          <Alert className="border-primary/30 bg-primary/5">
            <RiSearchLine className="w-4 h-4" />
            <AlertTitle className="font-serif">Processing</AlertTitle>
            <AlertDescription>{statusMessage}</AlertDescription>
          </Alert>
        )}
        {generationError && (
          <Alert variant="destructive">
            <RiErrorWarningLine className="w-4 h-4" />
            <AlertTitle className="font-serif">Error</AlertTitle>
            <AlertDescription>{generationError}</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* ICP Criteria Form - 3 cols */}
          <div className="lg:col-span-3">
            <Card className="border-border/40">
              <CardHeader>
                <CardTitle className="font-serif text-lg flex items-center gap-2">
                  <RiSearchLine className="w-5 h-5 text-primary" />
                  ICP Criteria
                </CardTitle>
                <CardDescription>Define the characteristics of your ideal prospects</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <TagInput
                  label="Target Industries"
                  icon={<RiBuilding4Line className="w-4 h-4 text-primary" />}
                  tags={industries}
                  onAdd={(tag) => setIndustries((prev) => [...prev, tag])}
                  onRemove={(idx) => setIndustries((prev) => prev.filter((_, i) => i !== idx))}
                  placeholder="Type industry and press Enter (e.g., SaaS, FinTech)"
                />

                <div className="space-y-2">
                  <Label className="font-sans text-sm font-medium flex items-center gap-2">
                    <RiBuilding2Line className="w-4 h-4 text-primary" />
                    Company Size (Employees)
                  </Label>
                  <div className="flex items-center gap-3">
                    <Input
                      type="number"
                      value={sizeMin}
                      onChange={(e) => setSizeMin(e.target.value)}
                      placeholder="Min"
                      className="bg-background border-border/50 w-28"
                    />
                    <span className="text-sm text-muted-foreground">to</span>
                    <Input
                      type="number"
                      value={sizeMax}
                      onChange={(e) => setSizeMax(e.target.value)}
                      placeholder="Max"
                      className="bg-background border-border/50 w-28"
                    />
                    <span className="text-xs text-muted-foreground">employees</span>
                  </div>
                </div>

                <TagInput
                  label="Geographies"
                  icon={<RiGlobalLine className="w-4 h-4 text-primary" />}
                  tags={geographies}
                  onAdd={(tag) => setGeographies((prev) => [...prev, tag])}
                  onRemove={(idx) => setGeographies((prev) => prev.filter((_, i) => i !== idx))}
                  placeholder="Type location and press Enter (e.g., San Francisco, CA)"
                />

                <TagInput
                  label="Target Roles"
                  icon={<RiUserLine className="w-4 h-4 text-primary" />}
                  tags={roles}
                  onAdd={(tag) => setRoles((prev) => [...prev, tag])}
                  onRemove={(idx) => setRoles((prev) => prev.filter((_, i) => i !== idx))}
                  placeholder="Type role and press Enter (e.g., VP Sales, CRO)"
                />

                <TagInput
                  label="Competitor Exclusion List"
                  icon={<RiCloseCircleLine className="w-4 h-4 text-destructive" />}
                  tags={competitors}
                  onAdd={(tag) => setCompetitors((prev) => [...prev, tag])}
                  onRemove={(idx) => setCompetitors((prev) => prev.filter((_, i) => i !== idx))}
                  placeholder="Exclude companies (press Enter to add)"
                  variant="warning"
                />

                <Separator />

                <Button
                  onClick={handleGenerateCampaign}
                  disabled={generating || industries.length === 0}
                  className="w-full h-11 font-sans font-medium"
                >
                  {generating ? (
                    <>
                      <RiRefreshLine className="w-4 h-4 mr-2 animate-spin" />
                      Generating Campaign...
                    </>
                  ) : (
                    <>
                      <RiSendPlaneLine className="w-4 h-4 mr-2" />
                      Generate Outreach Campaign
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Loading skeleton when generating */}
            {generating && (
              <Card className="mt-6 border-border/40">
                <CardContent className="p-6 space-y-4">
                  <Skeleton className="h-5 w-48" />
                  <div className="space-y-3">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="flex items-center gap-3">
                        <Skeleton className="h-10 w-10 rounded-lg" />
                        <div className="space-y-1 flex-1">
                          <Skeleton className="h-4 w-2/3" />
                          <Skeleton className="h-3 w-1/3" />
                        </div>
                        <Skeleton className="h-6 w-14 rounded-full" />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Campaign History - 2 cols */}
          <div className="lg:col-span-2">
            <Card className="border-border/40">
              <CardHeader>
                <CardTitle className="font-serif text-lg flex items-center gap-2">
                  <RiTimeLine className="w-5 h-5 text-primary" />
                  Campaign History
                </CardTitle>
                <CardDescription>{campaignHistory.length} campaigns</CardDescription>
              </CardHeader>
              <CardContent>
                {campaignHistory.length === 0 ? (
                  <div className="text-center py-12">
                    <RiMailLine className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">No campaigns yet</p>
                    <p className="text-xs text-muted-foreground mt-1">Generate your first campaign to get started</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[420px]">
                    <div className="space-y-3 pr-3">
                      {campaignHistory.map((campaign) => (
                        <Card key={campaign.id} className="border-border/30">
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between">
                              <div className="min-w-0 flex-1">
                                <h4 className="font-serif text-sm font-semibold truncate">{campaign.name}</h4>
                                <p className="text-xs text-muted-foreground mt-0.5">{campaign.date}</p>
                              </div>
                              <Badge
                                variant={campaign.status === 'Sent' ? 'default' : campaign.status === 'Partial' ? 'secondary' : 'outline'}
                                className="text-xs shrink-0 ml-2"
                              >
                                {campaign.status}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-2 mt-2">
                              <span className="text-xs text-muted-foreground">{campaign.prospectCount} prospects</span>
                              <span className="text-xs text-muted-foreground">-</span>
                              <div className="flex gap-1">
                                {Array.isArray(campaign.industries) &&
                                  campaign.industries.slice(0, 2).map((ind, j) => (
                                    <Badge key={j} variant="outline" className="text-xs py-0">
                                      {ind}
                                    </Badge>
                                  ))}
                                {Array.isArray(campaign.industries) && campaign.industries.length > 2 && (
                                  <span className="text-xs text-muted-foreground">+{campaign.industries.length - 2}</span>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>

            {/* Settings placeholder */}
            <Card className="border-border/40 mt-6">
              <CardHeader>
                <CardTitle className="font-serif text-lg flex items-center gap-2">
                  <RiSettings3Line className="w-5 h-5 text-primary" />
                  Quick Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Auto-approve high ICP scores</span>
                  <Switch />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Email signature attached</span>
                  <Switch defaultChecked />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )

  // ---------------------------------------------------------------------------
  // Screen: Review
  // ---------------------------------------------------------------------------
  const selectedProspect = prospects[selectedProspectIndex] ?? null
  const currentSubject = editedSubjects[selectedProspectIndex] ?? selectedProspect?.subject_line ?? ''
  const currentBody = editedBodies[selectedProspectIndex] ?? selectedProspect?.email_body ?? ''
  const currentEmail = editedEmails[selectedProspectIndex] ?? selectedProspect?.recipient_email ?? ''

  const reviewScreen = (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Review header */}
      <div className="border-b border-border/30 bg-card px-6 py-4">
        <div className="flex items-center justify-between max-w-full">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" className="gap-2" onClick={handleBackToDashboard}>
              <RiArrowLeftLine className="w-4 h-4" />
              Back
            </Button>
            <Separator orientation="vertical" className="h-6" />
            <div>
              <h2 className="font-serif text-lg font-semibold">Campaign Review</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {prospects.length} prospects found - {approvedIndices.length} approved
                {campaignId && <span className="ml-2 text-primary">ID: {campaignId}</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle-review" className="text-sm text-muted-foreground">Sample Data</Label>
              <Switch id="sample-toggle-review" checked={showSampleData} onCheckedChange={setShowSampleData} />
            </div>
            <Button
              onClick={handleSendEmails}
              disabled={sending || approvedIndices.length === 0}
              className="gap-2"
            >
              {sending ? (
                <>
                  <RiRefreshLine className="w-4 h-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <RiSendPlaneLine className="w-4 h-4" />
                  Send {approvedIndices.length} Email{approvedIndices.length !== 1 ? 's' : ''}
                </>
              )}
            </Button>
          </div>
        </div>
        {/* Campaign summary */}
        {campaignSummary && (
          <div className="mt-3 bg-primary/5 rounded-md p-3 border border-primary/10">
            <p className="text-sm">{renderMarkdown(campaignSummary)}</p>
          </div>
        )}
        {/* Errors */}
        {sendError && (
          <Alert variant="destructive" className="mt-3">
            <RiErrorWarningLine className="w-4 h-4" />
            <AlertTitle className="font-serif">Send Error</AlertTitle>
            <AlertDescription>{sendError}</AlertDescription>
          </Alert>
        )}
        {statusMessage && sending && (
          <Alert className="mt-3 border-primary/30 bg-primary/5">
            <RiMailSendLine className="w-4 h-4" />
            <AlertTitle className="font-serif">Sending</AlertTitle>
            <AlertDescription>{statusMessage}</AlertDescription>
          </Alert>
        )}
      </div>

      {/* Master-detail layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Prospect list - left */}
        <div className="w-[340px] shrink-0 border-r border-border/30 flex flex-col">
          <div className="p-3 border-b border-border/30 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Checkbox
                checked={allApproved}
                onCheckedChange={(checked) => handleToggleAll(checked === true)}
              />
              <span className="text-xs font-medium">Select All</span>
            </div>
            <Badge variant="outline" className="text-xs">{prospects.length} total</Badge>
          </div>
          {sending ? (
            <SkeletonProspectCards />
          ) : (
            <ScrollArea className="flex-1">
              <div className="space-y-2 p-3">
                {prospects.map((prospect, i) => (
                  <ProspectCard
                    key={i}
                    prospect={prospect}
                    isSelected={selectedProspectIndex === i}
                    isApproved={approvedMap[i] ?? false}
                    onSelect={() => setSelectedProspectIndex(i)}
                    onToggleApproval={() => setApprovedMap((prev) => ({ ...prev, [i]: !prev[i] }))}
                  />
                ))}
              </div>
            </ScrollArea>
          )}
        </div>

        {/* Detail - right */}
        <div className="flex-1 overflow-hidden">
          {sending ? (
            <SkeletonDetail />
          ) : selectedProspect ? (
            <ScrollArea className="h-full">
              <div className="p-6">
                <ProspectDetail
                  prospect={selectedProspect}
                  editedSubject={currentSubject}
                  editedBody={currentBody}
                  editedEmail={currentEmail}
                  onSubjectChange={(v) => setEditedSubjects((prev) => ({ ...prev, [selectedProspectIndex]: v }))}
                  onBodyChange={(v) => setEditedBodies((prev) => ({ ...prev, [selectedProspectIndex]: v }))}
                  onEmailChange={(v) => setEditedEmails((prev) => ({ ...prev, [selectedProspectIndex]: v }))}
                />
              </div>
            </ScrollArea>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <RiUserLine className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Select a prospect to view details</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )

  // ---------------------------------------------------------------------------
  // Screen: Confirmation
  // ---------------------------------------------------------------------------
  const totalPending = (deliveryReport?.length ?? 0) - totalSent - totalFailed

  const confirmationScreen = (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-5xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" className="gap-2" onClick={handleBackToDashboard}>
              <RiArrowLeftLine className="w-4 h-4" />
              Back to Dashboard
            </Button>
            <Separator orientation="vertical" className="h-6" />
            <div>
              <h2 className="font-serif text-xl font-bold">Send Results</h2>
              <p className="text-sm text-muted-foreground">Email delivery confirmation</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Label htmlFor="sample-toggle-confirm" className="text-sm text-muted-foreground">Sample Data</Label>
            <Switch id="sample-toggle-confirm" checked={showSampleData} onCheckedChange={setShowSampleData} />
          </div>
        </div>

        {/* Metric cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <MetricCard
            icon={<RiCheckboxCircleLine className="w-6 h-6 text-green-700" />}
            label="Emails Sent"
            value={totalSent}
            color="bg-green-100"
          />
          <MetricCard
            icon={<RiCloseCircleLine className="w-6 h-6 text-red-700" />}
            label="Failed"
            value={totalFailed}
            color="bg-red-100"
          />
          <MetricCard
            icon={<RiTimeLine className="w-6 h-6 text-amber-700" />}
            label="Pending"
            value={totalPending > 0 ? totalPending : 0}
            color="bg-amber-100"
          />
        </div>

        {/* Summary */}
        {deliverySummary && (
          <Card className="border-border/40">
            <CardContent className="p-4">
              <div className="text-sm">{renderMarkdown(deliverySummary)}</div>
            </CardContent>
          </Card>
        )}

        {/* Delivery table */}
        <Card className="border-border/40">
          <CardHeader>
            <CardTitle className="font-serif text-lg">Delivery Report</CardTitle>
          </CardHeader>
          <CardContent>
            {deliveryReport.length === 0 ? (
              <div className="text-center py-8">
                <RiMailLine className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No delivery data available</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="font-serif">Recipient</TableHead>
                    <TableHead className="font-serif">Company</TableHead>
                    <TableHead className="font-serif">Subject</TableHead>
                    <TableHead className="font-serif">Status</TableHead>
                    <TableHead className="font-serif">Timestamp</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deliveryReport.map((item, i) => {
                    const statusLower = (item?.status ?? '').toLowerCase()
                    const isSent = statusLower === 'sent' || statusLower === 'success' || statusLower === 'delivered'
                    return (
                      <TableRow key={i}>
                        <TableCell>
                          <div>
                            <p className="text-sm font-medium">{item?.recipient_name ?? ''}</p>
                            <p className="text-xs text-muted-foreground">{item?.recipient_email ?? ''}</p>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{item?.company_name ?? ''}</TableCell>
                        <TableCell className="text-sm max-w-[200px] truncate">{item?.subject_line ?? ''}</TableCell>
                        <TableCell>
                          <Badge variant={getStatusBadgeVariant(item?.status ?? '')} className="gap-1">
                            {isSent ? <RiCheckboxCircleLine className="w-3 h-3" /> : <RiCloseCircleLine className="w-3 h-3" />}
                            {item?.status ?? 'Unknown'}
                          </Badge>
                          {item?.error_message && (
                            <p className="text-xs text-destructive mt-1">{item.error_message}</p>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item?.timestamp ? new Date(item.timestamp).toLocaleString() : ''}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Back button */}
        <div className="flex justify-center pt-4">
          <Button variant="outline" className="gap-2" onClick={handleBackToDashboard}>
            <RiDashboardLine className="w-4 h-4" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    </div>
  )

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div className="min-h-screen h-screen flex bg-background text-foreground">
      {sidebarNav}
      {currentScreen === 'dashboard' && dashboardScreen}
      {currentScreen === 'review' && reviewScreen}
      {currentScreen === 'confirmation' && confirmationScreen}
    </div>
  )
}
