import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  renderWithProviders,
  setupAuthUser,
  mockAdminUser,
  mockDeveloperUser,
} from './test-utils';
import { AgentRegistryPage } from '@/features/agents/AgentRegistryPage';
import { agentApi } from '@/features/agents/agentApi';
import type { AgentDetail } from '@/features/agents/types';

vi.mock('@/features/agents/agentApi', () => ({
  agentApi: {
    listAgents: vi.fn(),
    createAgent: vi.fn(),
    deleteAgent: vi.fn(),
    listTools: vi.fn(),
    listCredentials: vi.fn(),
    publishVersion: vi.fn(),
    listVersions: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/features/platform/platformApi', () => ({
  platformApi: {
    fetchPlatformDefaults: vi.fn().mockResolvedValue({
      reliability_default_threshold: 0.85,
    }),
  },
}));

const mockAgentsList: AgentDetail[] = [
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
      published_at: '2026-11-20T10:05:00Z',
      configuration: {
        prompt_template: 'Analyze dispute evidence strictly.',
        tools: ['core_sql_query', 'chargeback_fetch'],
        reliability_threshold: 0.85,
        execution_mode: 'durable',
      },
    },
    draft_version: {
      id: 'ver_cb_v2_draft',
      agent_id: 'agent_chargeback_1',
      version_number: 2,
      published: false,
      created_at: '2026-11-22T14:30:00Z',
      updated_at: '2026-11-22T14:30:00Z',
      configuration: {
        prompt_template: 'Analyze dispute evidence with LLM guardrails.',
        tools: ['core_sql_query', 'chargeback_fetch', 'fraud_score'],
        reliability_threshold: 0.9,
        execution_mode: 'durable',
      },
    },
  },
  {
    agent: {
      id: 'agent_kyc_draft_only',
      tenant_id: 'tenant_acme',
      name: 'KYC Document Validator',
      created_at: '2026-11-21T09:00:00Z',
      updated_at: '2026-11-21T09:00:00Z',
    },
    latest_published_version: undefined,
    draft_version: {
      id: 'ver_kyc_v1_draft',
      agent_id: 'agent_kyc_draft_only',
      version_number: 1,
      published: false,
      created_at: '2026-11-21T09:00:00Z',
      updated_at: '2026-11-21T09:00:00Z',
      configuration: {
        prompt_template: 'Verify passport OCR data.',
        tools: ['ocr_scan'],
        reliability_threshold: 0.8,
        execution_mode: 'realtime',
      },
    },
  },
];

describe('Agent Registry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupAuthUser(mockDeveloperUser);
    vi.mocked(agentApi.listAgents).mockResolvedValue({
      agents: mockAgentsList,
      total_count: 2,
      next_page_token: '',
    });
    vi.mocked(agentApi.listTools).mockResolvedValue([]);
    vi.mocked(agentApi.listCredentials).mockResolvedValue([]);
  });

  describe('Agent Listing', () => {
    it('renders the list of registered agents with active version and execution mode', async () => {
      renderWithProviders(<AgentRegistryPage />);

      await waitFor(() => {
        expect(
          screen.getByText('Chargeback Dispute Investigator')
        ).toBeInTheDocument();
        expect(screen.getByText('KYC Document Validator')).toBeInTheDocument();
      });

      // Chargeback has published version 1
      expect(screen.getByText('v1')).toBeInTheDocument();
      // Execution mode badges
      expect(screen.getByText('durable')).toBeInTheDocument();
      expect(screen.getByText('realtime')).toBeInTheDocument();
    });

    it('filters agent table dynamically based on search query', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AgentRegistryPage />);

      await waitFor(() => {
        expect(
          screen.getByText('Chargeback Dispute Investigator')
        ).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText('Filter by name or ID');
      await user.type(searchInput, 'Dispute');

      expect(
        screen.getByText('Chargeback Dispute Investigator')
      ).toBeInTheDocument();
      expect(screen.queryByText('KYC Document Validator')).not.toBeInTheDocument();
    });
  });

  describe('Published and Unpublished Version States', () => {
    it('distinguishes between published and draft status badges', async () => {
      renderWithProviders(<AgentRegistryPage />);

      await waitFor(() => {
        expect(screen.getByText('published')).toBeInTheDocument();
        expect(screen.getByText('draft')).toBeInTheDocument();
      });
    });

    it('clicking an agent switches screen view to configuration inspector', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AgentRegistryPage />);

      await waitFor(() => {
        expect(
          screen.getByText('Chargeback Dispute Investigator')
        ).toBeInTheDocument();
      });

      const row = screen.getByText('Chargeback Dispute Investigator').closest('tr');
      expect(row).not.toBeNull();
      if (row) {
        await user.click(row);
      }

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { level: 2, name: 'Chargeback Dispute Investigator' })
        ).toBeInTheDocument();
        expect(screen.getByText(/Draft unpublished/i)).toBeInTheDocument();
      });
    });
  });

  describe('Agent Creation and Validation', () => {
    it('opens Register Agent modal and validates required display name', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AgentRegistryPage />);

      await waitFor(() => {
        expect(
          screen.getByText('Chargeback Dispute Investigator')
        ).toBeInTheDocument();
      });

      const openRegisterBtn = screen.getByRole('button', { name: /Register agent/i });
      await user.click(openRegisterBtn);

      expect(screen.getByText('Creates a draft. Nothing runs until you publish a version.')).toBeInTheDocument();

      // Submit form without typing name
      const nameInput = screen.getByPlaceholderText(/e.g. Chargeback Investigator/i);
      const modalForm = nameInput.closest('form')!;
      const submitBtn = within(modalForm).getByRole('button', { name: /Register agent/i });
      await user.click(submitBtn);

      expect(screen.getByText('Display name is required')).toBeInTheDocument();
      expect(agentApi.createAgent).not.toHaveBeenCalled();
    });

    it('creates agent successfully with valid inputs and closes modal', async () => {
      const user = userEvent.setup();
      const newAgentDetail: AgentDetail = {
        agent: {
          id: 'agent_new_1',
          tenant_id: 'tenant_acme',
          name: 'Order Routing Agent',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        draft_version: {
          id: 'ver_new_v1_draft',
          agent_id: 'agent_new_1',
          version_number: 1,
          published: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          configuration: {
            prompt_template: 'Route incoming orders based on location.',
            tools: [],
            reliability_threshold: 0.85,
            execution_mode: 'durable',
          },
        },
      };

      vi.mocked(agentApi.createAgent).mockResolvedValueOnce(newAgentDetail);

      renderWithProviders(<AgentRegistryPage />);

      await waitFor(() => {
        expect(
          screen.getByText('Chargeback Dispute Investigator')
        ).toBeInTheDocument();
      });

      const openRegisterBtn = screen.getByRole('button', { name: /Register agent/i });
      await user.click(openRegisterBtn);

      const nameInput = screen.getByPlaceholderText(/e.g. Chargeback Investigator/i);
      await user.type(nameInput, 'Order Routing Agent');

      const modalForm = nameInput.closest('form')!;
      const submitBtn = within(modalForm).getByRole('button', { name: /Register agent/i });
      await user.click(submitBtn);

      await waitFor(() => {
        expect(agentApi.createAgent).toHaveBeenCalledWith({
          name: 'Order Routing Agent',
          execution_mode: 'durable',
          prompt_template: '',
          reliability_threshold: 0.85,
        });
      });
    });
  });

  describe('API Error Handling and Resilience', () => {
    it('displays error banner when agent listing fails with retry button', async () => {
      vi.mocked(agentApi.listAgents).mockRejectedValueOnce(
        new Error('Network error: Gateway timeout 504')
      );

      renderWithProviders(<AgentRegistryPage />);

      await waitFor(() => {
        expect(
          screen.getByText(/Failed to load agents: Network error: Gateway timeout 504/i)
        ).toBeInTheDocument();
      });

      const retryBtn = screen.getByRole('button', { name: /Retry/i });
      expect(retryBtn).toBeInTheDocument();
    });

    it('displays error inside registration modal when createAgent API call fails', async () => {
      const user = userEvent.setup();
      vi.mocked(agentApi.createAgent).mockRejectedValueOnce(
        new Error('Conflict: Agent with name already exists')
      );

      renderWithProviders(<AgentRegistryPage />);

      await waitFor(() => {
        expect(
          screen.getByText('Chargeback Dispute Investigator')
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /Register agent/i }));

      const nameInput = screen.getByPlaceholderText(/e.g. Chargeback Investigator/i);
      await user.type(nameInput, 'Duplicate Agent');

      const modalForm = nameInput.closest('form')!;
      const submitBtn = within(modalForm).getByRole('button', { name: /Register agent/i });
      await user.click(submitBtn);

      await waitFor(() => {
        expect(
          screen.getByText('Conflict: Agent with name already exists')
        ).toBeInTheDocument();
      });
    });
  });

  describe('Role-Based Actions', () => {
    it('hides delete action for agent_developer role', async () => {
      renderWithProviders(<AgentRegistryPage />, { initialUser: mockDeveloperUser });

      await waitFor(() => {
        expect(
          screen.getByText('Chargeback Dispute Investigator')
        ).toBeInTheDocument();
      });

      expect(screen.queryByText('Actions')).not.toBeInTheDocument();
      expect(screen.queryByTitle(/Delete agent/i)).not.toBeInTheDocument();
    });

    it('shows delete action for company_admin role', async () => {
      renderWithProviders(<AgentRegistryPage />, { initialUser: mockAdminUser });

      await waitFor(() => {
        expect(
          screen.getByText('Chargeback Dispute Investigator')
        ).toBeInTheDocument();
      });

      expect(screen.getByText('Actions')).toBeInTheDocument();
      expect(screen.getAllByTitle(/Delete agent/i).length).toBeGreaterThan(0);
    });
  });
});
