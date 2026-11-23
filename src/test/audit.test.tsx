import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  renderWithProviders,
  setupAuthUser,
  mockAdminUser,
} from './test-utils';
import { AuditTrailPage } from '@/features/audit/AuditTrailPage';
import { auditApi } from '@/features/audit/auditApi';
import type { AuditEventItem, ChainVerificationResult } from '@/features/audit/types';

vi.mock('@/features/audit/auditApi', () => ({
  auditApi: {
    fetchAuditEvents: vi.fn(),
    verifyHashChain: vi.fn(),
  },
}));

const mockAuditItems: AuditEventItem[] = [
  {
    seq: 2,
    id: 'audit_rec_002',
    timestamp: '2026-11-23T15:00:00Z',
    execution_id: 'exec_durable_202',
    agent_id: 'agent_chargeback_1',
    agent_name: 'Chargeback Dispute Investigator',
    source: 'human',
    action_type: 'human_resolution',
    decision: 'OVERRIDE_REJECT',
    outcome: 'overridden',
    confidence: 0.62,
    reliability_threshold: 0.85,
    prev_hash: '0000aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb',
    hash: '1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb8888cccc',
    reviewer_id: 'usr_reviewer_1',
    case_id: 'case_esc_001',
    duration_ms: 120,
    agent_reasoning: 'Human reviewer detected contradictory merchant statements.',
  },
  {
    seq: 1,
    id: 'audit_rec_001',
    timestamp: '2026-11-23T14:00:00Z',
    execution_id: 'exec_durable_101',
    agent_id: 'agent_chargeback_1',
    agent_name: 'Chargeback Dispute Investigator',
    source: 'agent',
    action_type: 'agent_execution',
    decision: 'APPROVE',
    outcome: 'allowed',
    confidence: 0.94,
    reliability_threshold: 0.85,
    prev_hash: '0000000000000000000000000000000000000000000000000000000000000000',
    hash: '0000aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb',
    duration_ms: 380,
  },
];

const mockValidProof: ChainVerificationResult = {
  isValid: true,
  verifiedCount: 2,
  headSeq: 2,
  headHash: '1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb8888cccc',
  rootHash: '0000000000000000000000000000000000000000000000000000000000000000',
  durationMs: 4.25,
  lastEntryTime: '2026-11-23T15:00:00Z',
  blocks: [
    {
      seq: 1,
      hash: '0000aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb',
      prev_hash: '0000000000000000000000000000000000000000000000000000000000000000',
      calculated_hash: '0000aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb',
      timestamp: '2026-11-23T14:00:00Z',
      is_valid: true,
    },
    {
      seq: 2,
      hash: '1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb8888cccc',
      prev_hash: '0000aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb',
      calculated_hash: '1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb8888cccc',
      timestamp: '2026-11-23T15:00:00Z',
      is_valid: true,
    },
  ],
};

const mockInvalidProof: ChainVerificationResult = {
  isValid: false,
  verifiedCount: 2,
  headSeq: 2,
  headHash: '1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb8888cccc',
  rootHash: '0000000000000000000000000000000000000000000000000000000000000000',
  durationMs: 3.8,
  lastEntryTime: '2026-11-23T15:00:00Z',
  blocks: [
    {
      seq: 1,
      hash: '0000aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb',
      prev_hash: '0000000000000000000000000000000000000000000000000000000000000000',
      calculated_hash: '0000aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb',
      timestamp: '2026-11-23T14:00:00Z',
      is_valid: true,
    },
    {
      seq: 2,
      hash: '1111bbbb2222cccc3333dddd4444eeee5555ffff6666aaaa7777bbbb8888cccc',
      prev_hash: 'CORRUPTED_PREV_HASH',
      calculated_hash: 'DIFFERENT_HASH',
      timestamp: '2026-11-23T15:00:00Z',
      is_valid: false,
    },
  ],
};

describe('Audit Trail (Cryptographic Ledger)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupAuthUser(mockAdminUser);
    vi.mocked(auditApi.fetchAuditEvents).mockResolvedValue(mockAuditItems);
    vi.mocked(auditApi.verifyHashChain).mockResolvedValue(mockValidProof);
  });

  describe('Audit Event Listing', () => {
    it('renders sequential audit entries and chain head statistics', async () => {
      renderWithProviders(<AuditTrailPage />);

      await waitFor(() => {
        expect(screen.getByText('Audit trail')).toBeInTheDocument();
        expect(screen.getByText('exec_durable_202')).toBeInTheDocument();
        expect(screen.getByText('exec_durable_101')).toBeInTheDocument();
        expect(screen.getByText('read-only')).toBeInTheDocument();
        expect(screen.getByText('append-only')).toBeInTheDocument();
      });

      // Chain head stats at top
      expect(screen.getByText(/chain head/i)).toBeInTheDocument();
      expect(screen.getByText('#2')).toBeInTheDocument();
    });

    it('expands row details when clicking an audit entry', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AuditTrailPage />);

      await waitFor(() => {
        expect(screen.getByText('exec_durable_202')).toBeInTheDocument();
      });

      const row = screen.getByText('exec_durable_202').closest('tr');
      expect(row).not.toBeNull();
      if (row) {
        await user.click(row);
      }

      await waitFor(() => {
        expect(screen.getByText('View Run Trace')).toBeInTheDocument();
        expect(screen.getByText(/Adjudicated Review Case:/i)).toBeInTheDocument();
      });
    });
  });

  describe('Event Filtering', () => {
    it('filters ledger entries by search query', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AuditTrailPage />);

      await waitFor(() => {
        expect(screen.getByText('exec_durable_202')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText('Execution ID, seq, hash, actor');
      await user.type(searchInput, 'exec_durable_101');

      expect(screen.getByText('exec_durable_101')).toBeInTheDocument();
      expect(screen.queryByText('exec_durable_202')).not.toBeInTheDocument();
    });

    it('filters ledger entries by source button', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AuditTrailPage />);

      await waitFor(() => {
        expect(screen.getByText('exec_durable_202')).toBeInTheDocument();
      });

      const humanSourceBtn = screen.getByRole('button', { name: /Human \(reviewed\)/i });
      await user.click(humanSourceBtn);

      expect(screen.getByText('exec_durable_202')).toBeInTheDocument();
      expect(screen.queryByText('exec_durable_101')).not.toBeInTheDocument();
    });
  });

  describe('Empty and Error States', () => {
    it('displays empty state notice when filter matches zero entries', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AuditTrailPage />);

      await waitFor(() => {
        expect(screen.getByText('exec_durable_202')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText('Execution ID, seq, hash, actor');
      await user.type(searchInput, 'non_existent_execution_id');

      expect(
        screen.getByText('No audit ledger entries match your filter criteria.')
      ).toBeInTheDocument();
    });

    it('renders error notice and retry button when fetchAuditEvents fails', async () => {
      vi.mocked(auditApi.fetchAuditEvents).mockRejectedValueOnce(
        new Error('Database connection reset 503')
      );

      renderWithProviders(<AuditTrailPage />);

      await waitFor(() => {
        expect(screen.getByText('Unable to load audit events')).toBeInTheDocument();
        expect(screen.getByText('Database connection reset 503')).toBeInTheDocument();
      });

      expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
    });
  });

  describe('Chain Integrity Verification Modal Interaction', () => {
    it('verifies hash-chain and displays intact verification proof', async () => {
      const user = userEvent.setup();
      renderWithProviders(<AuditTrailPage />);

      await waitFor(() => {
        expect(screen.getByText('exec_durable_202')).toBeInTheDocument();
      });

      const verifyBtn = screen.getByRole('button', { name: /Verify Chain Integrity/i });
      await user.click(verifyBtn);

      await waitFor(() => {
        expect(auditApi.verifyHashChain).toHaveBeenCalledWith(mockAuditItems);
        expect(
          screen.getByText('Chain Status: Intact — 100% Cryptographically Validated')
        ).toBeInTheDocument();
        expect(screen.getByText('SHA-256 Proof')).toBeInTheDocument();
        expect(screen.getByText('Download Proof (.json)')).toBeInTheDocument();
      });
    });

    it('displays discrepancy alert when hash-chain verification detects tampering', async () => {
      const user = userEvent.setup();
      vi.mocked(auditApi.verifyHashChain).mockResolvedValueOnce(mockInvalidProof);

      renderWithProviders(<AuditTrailPage />);

      await waitFor(() => {
        expect(screen.getByText('exec_durable_202')).toBeInTheDocument();
      });

      const verifyBtn = screen.getByRole('button', { name: /Verify Chain Integrity/i });
      await user.click(verifyBtn);

      await waitFor(() => {
        expect(screen.getByText('Integrity Discrepancy Detected')).toBeInTheDocument();
        expect(
          screen.getByText(/One or more blocks failed hash verification/i)
        ).toBeInTheDocument();
      });
    });
  });
});
