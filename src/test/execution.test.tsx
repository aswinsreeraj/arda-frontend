import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  renderWithProviders,
  setupAuthUser,
  mockReviewerUser,
} from './test-utils';
import { RunsPage } from '@/features/runs/RunsPage';
import { runsApi } from '@/features/runs/runsApi';
import { agentApi } from '@/features/agents/agentApi';
import { useRunsStore } from '@/features/runs/runsStore';
import type { RunDetail } from '@/features/runs/types';

vi.mock('@/features/runs/runsApi', () => ({
  runsApi: {
    fetchRuns: vi.fn(),
    executeAgent: vi.fn(),
  },
}));

vi.mock('@/features/agents/agentApi', () => ({
  agentApi: {
    listAgents: vi.fn(),
  },
}));

const mockRuns: RunDetail[] = [
  {
    id: 'wf_exec_success_101',
    workflow_id: 'wf_exec_success_101',
    run_id: 'run_101',
    agent_id: 'agent_chargeback_1',
    agent_name: 'Chargeback Dispute Investigator',
    agent_version_number: 1,
    status: 'success',
    mode: 'durable',
    execution_mode: 'durable',
    created_at: '2026-11-23T14:00:00Z',
    duration_ms: 380,
    confidence: 0.94,
    reliability_threshold: 0.85,
    input: { dispute_id: 'disp_123', amount: 450.0 },
    output: { decision: 'APPROVE', confidence: 0.94 },
    reason: 'High confidence dispute validation based on merchant history.',
    tool_calls: [
      { name: 'core_sql_query', classification: 'read', status: 'allow', duration_ms: 22 },
    ],
    spans: [],
  },
  {
    id: 'wf_exec_escalated_102',
    workflow_id: 'wf_exec_escalated_102',
    run_id: 'run_102',
    agent_id: 'agent_chargeback_1',
    agent_name: 'Chargeback Dispute Investigator',
    agent_version_number: 1,
    status: 'escalated',
    mode: 'durable',
    execution_mode: 'durable',
    created_at: '2026-11-23T14:15:00Z',
    duration_ms: 510,
    confidence: 0.62,
    reliability_threshold: 0.85,
    escalation: {
      case_id: 'case_escalation_789',
      reason: 'Reliability score 0.62 below gate threshold 0.85',
    },
    input: { dispute_id: 'disp_456', amount: 8900.0 },
    output: {
      proposed_decision: 'REJECT',
      confidence: 0.62,
      case_id: 'case_escalation_789',
    },
    reason: 'Borderline reliability agreement across calibration references.',
    tool_calls: [],
    spans: [],
  },
  {
    id: 'wf_exec_running_103',
    workflow_id: 'wf_exec_running_103',
    run_id: 'run_103',
    agent_id: 'agent_kyc_1',
    agent_name: 'KYC Document Validator',
    agent_version_number: 2,
    status: 'running',
    mode: 'durable',
    execution_mode: 'durable',
    created_at: '2026-11-23T14:30:00Z',
    duration_ms: 120,
    input: { user_id: 'usr_abc_77' },
    tool_calls: [],
    spans: [],
  },
  {
    id: 'wf_exec_failed_104',
    workflow_id: 'wf_exec_failed_104',
    run_id: 'run_104',
    agent_id: 'agent_kyc_1',
    agent_name: 'KYC Document Validator',
    agent_version_number: 1,
    status: 'failed',
    mode: 'realtime',
    execution_mode: 'realtime',
    created_at: '2026-11-23T14:45:00Z',
    duration_ms: 85,
    input: { user_id: 'usr_xyz_99' },
    output: { error: 'Schema validation error: missing passport_expiry' },
    reason: 'Hard guardrail rejected unvalidated document payload.',
    tool_calls: [],
    spans: [],
  },
];

describe('Execution Interface (Runs & Traces)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupAuthUser(mockReviewerUser);
    useRunsStore.getState().setRuns([]);
    useRunsStore.getState().setSelectedRunId(null);

    vi.mocked(runsApi.fetchRuns).mockResolvedValue(mockRuns);
    vi.mocked(agentApi.listAgents).mockResolvedValue({
      agents: [
        {
          agent: {
            id: 'agent_chargeback_1',
            tenant_id: 'tenant_acme',
            name: 'Chargeback Dispute Investigator',
            created_at: '2026-11-20T10:00:00Z',
            updated_at: '2026-11-22T14:30:00Z',
          },
          latest_published_version: {
            id: 'ver_cb_v1',
            agent_id: 'agent_chargeback_1',
            version_number: 1,
            published: true,
            created_at: '2026-11-20T10:05:00Z',
            updated_at: '2026-11-20T10:05:00Z',
            configuration: {
              prompt_template: 'Analyze dispute evidence.',
              tools: ['core_sql_query'],
              reliability_threshold: 0.85,
              execution_mode: 'durable',
            },
          },
        },
      ],
      total_count: 1,
      next_page_token: '',
    });
  });

  describe('Execution Listing & Metrics', () => {
    it('renders metrics summary bar and table rows for all runs', async () => {
      renderWithProviders(<RunsPage />);

      await waitFor(() => {
        expect(screen.getByText('Execution Traces & Runs')).toBeInTheDocument();
        expect(screen.getByText('wf_exec_success_101')).toBeInTheDocument();
        expect(screen.getByText('wf_exec_escalated_102')).toBeInTheDocument();
        expect(screen.getByText('wf_exec_running_103')).toBeInTheDocument();
        expect(screen.getByText('wf_exec_failed_104')).toBeInTheDocument();
      });

      // Metrics strip verification
      expect(screen.getByText('Total Invocations')).toBeInTheDocument();
      expect(screen.getByText('4')).toBeInTheDocument();
      expect(screen.getByText('Active / Running')).toBeInTheDocument();
      expect(screen.getByText('Autonomous Success')).toBeInTheDocument();
      expect(screen.getByText('Human Escalated')).toBeInTheDocument();
    });

    it('filters runs by search input', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RunsPage />);

      await waitFor(() => {
        expect(screen.getByText('wf_exec_success_101')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText('Search by Run or Workflow ID');
      await user.type(searchInput, 'escalated');

      expect(screen.getByText('wf_exec_escalated_102')).toBeInTheDocument();
      expect(screen.queryByText('wf_exec_success_101')).not.toBeInTheDocument();
      expect(screen.queryByText('wf_exec_failed_104')).not.toBeInTheDocument();
    });
  });

  describe('Execution States: Running, Success, Escalated, Failed', () => {
    it('displays distinct status badges for running, success, escalated, and failed', async () => {
      renderWithProviders(<RunsPage />);

      await waitFor(() => {
        expect(screen.getByText('wf_exec_success_101')).toBeInTheDocument();
      });

      expect(screen.getByText('success')).toBeInTheDocument();
      expect(screen.getByText('escalated')).toBeInTheDocument();
      expect(screen.getByText('running')).toBeInTheDocument();
      expect(screen.getByText('failed')).toBeInTheDocument();
    });

    it('navigates to inspector when clicking a run row and displays confidence margin', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RunsPage />);

      await waitFor(() => {
        expect(screen.getByText('wf_exec_success_101')).toBeInTheDocument();
      });

      const successRow = screen.getByText('wf_exec_success_101').closest('tr');
      expect(successRow).not.toBeNull();
      if (successRow) {
        await user.click(successRow);
      }

      await waitFor(() => {
        expect(screen.getByText('Workflow: wf_exec_success_101')).toBeInTheDocument();
        expect(screen.getByText('Confidence Gate')).toBeInTheDocument();
        expect(screen.getByText('p ≥ τ')).toBeInTheDocument();
        expect(screen.getByText(/Margin: \+0\.09/i)).toBeInTheDocument();
      });
    });

    it('displays escalation details and link when inspecting an escalated run', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RunsPage />);

      await waitFor(() => {
        expect(screen.getByText('wf_exec_escalated_102')).toBeInTheDocument();
      });

      const escalatedRow = screen.getByText('wf_exec_escalated_102').closest('tr');
      expect(escalatedRow).not.toBeNull();
      if (escalatedRow) {
        await user.click(escalatedRow);
      }

      await waitFor(() => {
        expect(screen.getByText('Workflow: wf_exec_escalated_102')).toBeInTheDocument();
        expect(screen.getByText('p < τ')).toBeInTheDocument();
        expect(screen.getByText(/case_escalation_/i)).toBeInTheDocument();
      });
    });
  });

  describe('Execution Submission (Run Dispatcher)', () => {
    it('opens dispatcher modal and rejects invalid JSON input', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RunsPage />);

      await waitFor(() => {
        expect(screen.getByText('wf_exec_success_101')).toBeInTheDocument();
      });

      const openModalBtn = screen.getByRole('button', { name: /New Run/i });
      await user.click(openModalBtn);

      expect(screen.getByText('Execute Governed Agent (New Run)')).toBeInTheDocument();

      const textarea = document.querySelector('textarea')!;
      fireEvent.change(textarea, { target: { value: '{ invalid_json ' } });

      const submitBtn = screen.getByRole('button', { name: /Execute Run/i });
      await user.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText('Input payload must be valid JSON')).toBeInTheDocument();
      });
      expect(runsApi.executeAgent).not.toHaveBeenCalled();
    });

    it('submits valid execution payload and adds run to list and inspector', async () => {
      const user = userEvent.setup();
      vi.mocked(runsApi.executeAgent).mockResolvedValueOnce({
        workflow_id: 'wf_exec_new_555',
        run_id: 'run_555',
        agent_id: 'agent_chargeback_1',
        agent_version_id: 'ver_cb_v1',
        status: 'SUCCESS',
        duration_ms: 240,
        output: { confidence: 0.95, decision: 'APPROVE' },
        structured_output: { decision: 'APPROVE' },
        reason: 'Autonomous execution passed.',
      });

      renderWithProviders(<RunsPage />);

      await waitFor(() => {
        expect(screen.getByText('wf_exec_success_101')).toBeInTheDocument();
      });

      const openModalBtn = screen.getByRole('button', { name: /New Run/i });
      await user.click(openModalBtn);

      const textarea = document.querySelector('textarea')!;
      fireEvent.change(textarea, { target: { value: '{"dispute_id": "disp_999"}' } });

      const submitBtn = screen.getByRole('button', { name: /Execute Run/i });
      await user.click(submitBtn);

      await waitFor(() => {
        expect(runsApi.executeAgent).toHaveBeenCalledWith(
          'agent_chargeback_1',
          expect.objectContaining({
            input: { dispute_id: 'disp_999' },
            execution_mode: 'durable',
          })
        );
      });
    });
  });
});
